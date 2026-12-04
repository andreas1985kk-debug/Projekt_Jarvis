// Many pictures in one go (an asset set of hundreds): the loop runs here, not in the chat, so the chat's context
// only sees a short summary per call. Prompts too long for FLUX are shortened, pictures made through ComfyUI, then
// checked by a local vision model (Ollama) and made again with another seed when they fail. Progress is kept in a
// file, so a call that runs out of time, a crash or a restart carries on where it stopped.
import fsSync from 'node:fs';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fluxWorkflow } from './comfy.mjs';

export const OLLAMA_URL = 'http://127.0.0.1:11434';
export const TRIES = 4;
// No example objects in here: a small model copies them into every prompt.
const SHORTEN = 'Rewrite this image prompt for FLUX in at most {words} English words: the object first, then its distinguishing features. Keep only what the prompt itself describes and add nothing. Drop camera angles, degrees, art-style words, reference-image mentions, background wording, file names and pixel sizes. Answer with the prompt only.';
const CHECK = 'This picture is a game asset. It is not ok if it shows any text, letters or numbers, any people, if the object is cut off at the edge, or if it does not match the description.';

/** Size to generate at: the asset's aspect, long side 1024–1536, both sides multiples of 64 (a script scales down later). */
export function genSize(width, height) {
  const w = Number(width) || 1024, h = Number(height) || 1024, long = Math.max(w, h);
  const s = Math.min(1536, Math.max(1024, long)) / long;
  return [w, h].map((n) => Math.max(64, Math.round((n * s) / 64) * 64));
}

/** One seed per family (internat_1…internat_3 → "internat"), so the stages of a building match. */
export function familySeed(id) {
  let h = 7;
  for (const c of String(id).replace(/_\d+$/, '')) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return h % 1_000_000;
}

const words = (s) => String(s ?? '').trim().split(/\s+/).filter(Boolean).length;

/** At most n words (small models overshoot a word limit): cut after the last full sentence that fits, else at n. */
export function capWords(text, n) {
  const w = String(text ?? '').trim().split(/\s+/).filter(Boolean);
  if (w.length <= n) return w.join(' ');
  const cut = w.slice(0, n).join(' '), end = cut.lastIndexOf('.');
  return (end > cut.length / 2 ? cut.slice(0, end + 1) : cut).replace(/[,;:\s]+$/, '');
}
// (Windows tools like PowerShell write JSON with a byte-order mark)
const readJson = async (f, dflt) => { try { return JSON.parse((await fs.readFile(f, 'utf8')).replace(/^﻿/, '')); } catch (e) { if (e.code === 'ENOENT') return dflt; throw new Error(`${path.basename(f)} is not valid JSON: ${e.message}`); } };

/**
 * Reads the jobs file and lists what it will write and read (for the safety checks), without making anything.
 * Jobs file (JSON): { items: [...] | "manifest.json", out_dir, style, styles: { regex: style }, overrides: { id: {...} },
 * model, max_words, shorten, check, progress, prompts }. An item: { id, prompt, width, height, path | filename,
 * seed?, start_image? ("@<id>" = another item's picture, or a file), denoise? }.
 */
export async function loadBatch(file) {
  const dir = path.dirname(file), at = (p) => path.resolve(dir, String(p));
  const spec = await readJson(file, null);
  if (!spec || typeof spec !== 'object') throw new Error(`No jobs file at ${file}.`);
  let items = typeof spec.items === 'string' ? await readJson(at(spec.items), null) : spec.items;
  if (items && !Array.isArray(items)) items = items.items ?? items.assets;
  if (!Array.isArray(items) || !items.length) throw new Error('The jobs file needs "items": a list, or the path of a JSON file with one.');
  const outDir = at(spec.out_dir ?? '.');
  const jobs = items.map((it) => ({ ...it, ...(spec.overrides?.[it.id] ?? {}) }));
  const byId = new Map();
  for (const j of jobs) {
    if (!j.id || byId.has(j.id)) throw new Error(`Every item needs its own id (${j.id ? `${j.id} twice` : 'one has none'}).`);
    if (!j.prompt) throw new Error(`Item ${j.id} has no prompt.`);
    byId.set(j.id, j);
  }
  for (const j of jobs) {
    // ComfyUI hands back PNG: a .jpg asset is saved as .png under its name (converting is the post-processing's job)
    j.out = path.join(outDir, String(j.path ?? j.filename ?? j.id)).replace(/(\.[a-z0-9]{2,4})?$/i, '.png');
    const s = j.start_image;
    if (s && String(s).startsWith('@') && !byId.has(String(s).slice(1))) throw new Error(`Item ${j.id} starts from ${s}, which is not in the list.`);
    j.startRef = s && String(s).startsWith('@') ? String(s).slice(1) : null;
    j.startFile = s && !j.startRef ? at(s) : null;
  }
  const seen = new Map();
  for (const j of jobs) {
    const k = j.out.toLowerCase(), other = seen.get(k);
    if (other) throw new Error(`${other} and ${j.id} would both be saved as ${path.basename(j.out)}: give one its own "path" in overrides.`);
    seen.set(k, j.id);
  }
  return { spec, jobs, byId, files: { progress: at(spec.progress ?? 'fortschritt.json'), prompts: at(spec.prompts ?? 'prompts_flux.json'), rework: at('offen_nacharbeit.txt') } };
}

/**
 * Waits on a picture that went to rework, also through a chain (haltestelle_4 → _3 → _2 in rework): no call can make
 * it until a human fixes that picture. status(job) gives the job's status in the progress file.
 */
const stuckOn = (byId, status) => {
  const stuck = (j, depth = 0) => status(j) === 'offen' && !!j.startRef && depth < byId.size
    && (status(byId.get(j.startRef)) === 'nacharbeit' || stuck(byId.get(j.startRef), depth + 1));
  return stuck;
};

/** What a next call still has to do: draw (not waiting on rework), or check when there is a model. One count for all. */
const openCount = (jobs, byId, status, model) => {
  const todo = model ? ['offen', 'erzeugt'] : ['offen'], stuck = stuckOn(byId, status);
  return jobs.filter((j) => todo.includes(status(j)) && !stuck(j)).length;
};

/**
 * How far a batch got, from its progress file: { done, total, open }. done counts every picture drawn, as the run's
 * "Bild 34/196" does; open is what a next call still has to do (draw, or check when there is a model).
 */
export async function batchProgress({ spec, jobs, byId, files }) {
  const prog = await readJson(files.progress, {}), status = (j) => prog[j.id]?.status ?? 'offen';
  return { done: jobs.filter((j) => status(j) !== 'offen').length, total: jobs.length, open: openCount(jobs, byId, status, spec.model) };
}

/**
 * Works through the batch until it is done or budgetMs is used up; call again to carry on. Returns a short summary.
 * comfy: createComfy(); fetchImpl and now are for tests.
 */
export async function runImageBatch(batch, { comfy, fetchImpl = fetch, now = Date.now, budgetMs = 20 * 60_000, ollama = OLLAMA_URL, log = () => {}, onProgress = () => {}, signal = null, progressFile = null }) {
  // progressFile: the same progress for whoever didn't start the run (Jarvis shows it in his status line); gone when it ends.
  if (progressFile) { const shown = onProgress; onProgress = (text) => { if (text) fsSync.writeFileSync(progressFile, JSON.stringify({ text, at: now() })); else fsSync.rmSync(progressFile, { force: true }); shown(text); }; }
  const { spec, jobs, byId, files } = batch, t0 = now(), timeUp = () => !!signal?.aborted || now() - t0 > budgetMs;
  const prog = await readJson(files.progress, {}), short = await readJson(files.prompts, {});
  const st = (j) => (prog[j.id] ??= { status: 'offen', tries: 0 });
  const save = () => fs.writeFile(files.progress, JSON.stringify(prog, null, 1));
  const mtime = (f) => fs.stat(f).then((s) => s.mtimeMs, () => null);
  for (const j of jobs) {
    const p = st(j);
    if (p.status === 'nacharbeit') {
      // A new call gives rejected pictures new tries (new seeds), unless a human replaced the file meanwhile.
      const m = await mtime(j.out);
      if (m !== null && p.mtime != null && m !== p.mtime) { p.status = 'geprüft'; delete p.reason; } else { p.status = 'offen'; p.tries ??= 0; p.limit = p.tries + TRIES; }
    } else if (p.status !== 'offen' && (await mtime(j.out)) === null) p.status = 'offen';
  }
  const model = spec.model ?? null, maxWords = Number(spec.max_words) || 70;
  const chat = async (content, extra = {}) => {
    const r = await fetchImpl(`${ollama}/api/chat`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ model, stream: false, think: false, keep_alive: '10m', messages: [{ role: 'user', content, ...extra.msg }], ...extra.body }) });
    if (!r.ok) throw new Error(`Ollama (${model}) answered ${r.status}: ${(await r.text().catch(() => '')).slice(0, 200)}`);
    return String((await r.json()).message?.content ?? '').trim();
  };
  const unload = () => fetchImpl(`${ollama}/api/generate`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ model, keep_alive: 0 }) }).catch(() => {});
  const style = (j) => {
    for (const [re, s] of Object.entries(spec.styles ?? {})) if (new RegExp(re).test(`${j.rel_path ?? ''}|${j.id}`)) return s;
    return spec.style ?? '';
  };
  const text = (j) => [short[j.id] ?? j.prompt, style(j)].filter(Boolean).join(', ');
  const made = model ? ['geprüft'] : ['erzeugt', 'geprüft'];
  // What it is doing, for the user (a status line): "Bild 34/196 · noch ~70 min".
  const done = () => jobs.filter((j) => made.includes(st(j).status) || st(j).status === 'nacharbeit').length;
  const eta = () => {
    const secs = jobs.map((j) => st(j).secs).filter((s) => typeof s === 'number'), left = jobs.length - done();
    return secs.length && left ? ` · noch ~${Math.max(1, Math.round((left * secs.reduce((a, b) => a + b, 0)) / secs.length / 60))} min` : '';
  };
  const tell = (text) => { try { onProgress(text); } catch {} };

  // 1. Prompts FLUX can read (it stops after ~256 tokens), kept in a file so they can be checked and reused.
  const longOnes = model ? jobs.filter((j) => !short[j.id] && words(j.prompt) > maxWords && st(j).status === 'offen') : [];
  if (longOnes.length) {
    for (const [i, j] of longOnes.entries()) {
      if (timeUp()) break;
      tell(`Bilder: Prompts kürzen ${i + 1}/${longOnes.length}`);
      await comfy.hold?.();
      short[j.id] = capWords((await chat(`${(spec.shorten ?? SHORTEN).replace('{words}', maxWords)}\n\n${j.prompt}`)).replace(/^["'`]+|["'`]+$/g, ''), maxWords);
      await fs.writeFile(files.prompts, JSON.stringify(short, null, 1));
    }
    await unload();
  }

  // 2. Make what is ready (its start picture, if another item's, already passed), then check it; again until done.
  let rounds = 0;
  while (!timeUp() && rounds++ < 50) {
    const ready = jobs.filter((j) => st(j).status === 'offen' && (!model || short[j.id] || words(j.prompt) <= maxWords) && (!j.startRef || made.includes(st(byId.get(j.startRef)).status)));
    if (!ready.length && !(model && jobs.some((j) => st(j).status === 'erzeugt'))) break; // (made last time but not checked: check now)
    for (const j of ready) {
      if (timeUp()) break;
      // Every picture already drawn counts, checked or not (counting only checked ones looked like starting over).
      tell(`Bild ${jobs.filter((x) => st(x).status !== 'offen').length + 1}/${jobs.length}: ${j.id}${eta()}`);
      const p = st(j), t = now(), [width, height] = genSize(j.width, j.height);
      p.seed = (Number.isFinite(Number(j.seed)) && j.seed !== null ? Number(j.seed) : familySeed(j.id)) + 1000 * p.tries;
      const start = j.startRef ? await comfy.upload(byId.get(j.startRef).out) : j.startFile ? await comfy.upload(j.startFile) : null;
      const png = await comfy.generate({ workflow: fluxWorkflow({ prompt: text(j), width, height, seed: p.seed, start, denoise: j.denoise ?? 0.6 }) });
      await fs.mkdir(path.dirname(j.out), { recursive: true });
      await fs.writeFile(j.out, png);
      Object.assign(p, { status: 'erzeugt', secs: Math.round((now() - t) / 1000) });
      log('made', j.id, p.secs);
      await save();
    }
    if (!model) continue;
    await comfy.free?.(); // the card to the checking model; FLUX loads again for the next round
    const toCheck = jobs.filter((x) => st(x).status === 'erzeugt');
    for (const [i, j] of toCheck.entries()) {
      if (timeUp()) break;
      tell(`Bilder prüfen ${i + 1}/${toCheck.length} (${done()}/${jobs.length} fertig)`);
      await comfy.hold?.();
      const p = st(j), img = (await fs.readFile(j.out)).toString('base64');
      const reply = await chat(`${spec.check ?? CHECK}\nDescription: ${short[j.id] ?? j.prompt}\nAnswer only with JSON: {"ok": true or false, "reason": "what is wrong, when not ok"}`, { msg: { images: [img] }, body: { format: 'json' } });
      let v; try { v = JSON.parse(reply); } catch { v = { ok: false, reason: `check gave no JSON: ${reply.slice(0, 80)}` }; }
      if (v.ok === true) { p.status = 'geprüft'; delete p.reason; } else {
        p.tries += 1; p.reason = String(v.reason || 'failed the check').slice(0, 200);
        p.status = p.tries >= (p.limit ?? TRIES) ? 'nacharbeit' : 'offen';
        if (p.status === 'nacharbeit') p.mtime = await mtime(j.out);
      }
      await save();
    }
    await unload();
  }

  // The card back to the chat model at once (a local one may be what has to read this summary).
  await comfy.release?.();
  tell('');
  // 3. What's left for a human, and a summary short enough for the chat.
  const rework = jobs.filter((j) => st(j).status === 'nacharbeit');
  const isStuck = stuckOn(byId, (j) => st(j).status), stuck = jobs.filter((j) => isStuck(j));
  await fs.writeFile(files.rework, [...rework.map((j) => `${j.id}: ${st(j).reason}`), ...stuck.map((j) => `${j.id}: wartet auf ${j.startRef}${st(byId.get(j.startRef)).status === 'nacharbeit' ? ' (Nacharbeit)' : ''}`)].join('\n'));
  await save();
  const count = (s) => jobs.filter((j) => st(j).status === s).length;
  const secs = jobs.map((j) => st(j).secs).filter(Boolean);
  const open = openCount(jobs, byId, (j) => st(j).status, model);
  return [
    `${jobs.length} pictures: ${count('geprüft')} checked ok, ${count('erzeugt')} made (not checked yet), ${count('offen')} still to make, ${rework.length} for rework.`,
    secs.length ? `About ${Math.round(secs.reduce((a, b) => a + b, 0) / secs.length)} s per picture.` : '',
    rework.length ? `Rework (in ${path.basename(files.rework)}): ${rework.slice(0, 8).map((j) => `${j.id} (${st(j).reason})`).join('; ')}${rework.length > 8 ? '; …' : ''}` : '',
    stuck.length ? `${stuck.length} wait on a picture that needs rework.` : '',
    open > 0 ? 'Not done yet: call make_images again with the same jobs file to carry on.' : 'Done: nothing left to make.',
  ].filter(Boolean).join('\n');
}
