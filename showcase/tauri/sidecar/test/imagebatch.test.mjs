// Many pictures in one go: shortening, stage chains, checking, retries, resuming. Run: node test/imagebatch.test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fluxWorkflow } from '../comfy.mjs';
import { TRIES, capWords, familySeed, genSize, loadBatch, runImageBatch } from '../imagebatch.mjs';

assert.deepEqual(genSize(1600, 1120), [1536, 1088], 'big: long side 1536, multiples of 64');
assert.deepEqual(genSize(64, 96), [704, 1024], 'small assets are made at 1024 and scaled down later');
assert.equal(familySeed('internat_1'), familySeed('internat_3'), 'one seed per family');
assert.equal(capWords('a b c', 5), 'a b c');
assert.equal(capWords('One two three. Four five six seven', 5), 'One two three.', 'cut after the last sentence that fits');
assert.equal(capWords('one, two, three, four, five, six', 4), 'one, two, three, four', 'else at the limit, no trailing comma');
assert.notEqual(familySeed('internat_1'), familySeed('fanshop_1'));

// Image-to-image: the start picture replaces the empty latent.
const i2i = fluxWorkflow({ prompt: 'x', width: 1536, height: 1024, seed: 5, start: 'jarvis_a.png', denoise: 0.55 });
assert.equal(i2i[6].class_type, 'VAEEncode');
assert.deepEqual(i2i[10].inputs, { image: 'jarvis_a.png' });
assert.equal(i2i[7].inputs.denoise, 0.55);
assert.equal(fluxWorkflow({ prompt: 'x' })[7].inputs.denoise, 1);

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'jarvis-batch-'));
try {
  const long = Array.from({ length: 90 }, (_, i) => `word${i}`).join(' ');
  fs.writeFileSync(path.join(dir, 'manifest.json'), '﻿' + JSON.stringify([ // with a BOM, as PowerShell writes it
    { id: 'haus_1', filename: 'haus_1.png', width: 1600, height: 1120, prompt: long },
    { id: 'haus_2', filename: 'haus_2.png', width: 1600, height: 1120, prompt: 'a bigger house' },
    { id: 'kiosk', filename: 'kiosk.png', width: 64, height: 96, prompt: 'a small kiosk' },
    { id: 'seite', rel_path: 'seiten/seite.png', filename: 'seite.png', width: 1920, height: 1080, prompt: 'a page' },
  ]));
  const jobsFile = path.join(dir, 'jobs.json');
  fs.writeFileSync(jobsFile, JSON.stringify({ items: 'manifest.json', out_dir: 'roh', style: 'iso style', styles: { '^seiten/': 'eye level' }, model: 'vision', overrides: { haus_2: { start_image: '@haus_1', denoise: 0.6 } } }));

  const made = [], uploads = [], calls = [];
  const comfy = {
    generate: async ({ workflow }) => { made.push(workflow); return Buffer.from('png'); },
    upload: async (f) => { uploads.push(path.basename(f)); return `jarvis_${path.basename(f)}`; },
    free: async () => calls.push('free'), hold: async () => calls.push('hold'),
  };
  let kioskChecks = 0;
  const fetchImpl = async (u, o) => {
    const b = JSON.parse(o.body);
    if (u.endsWith('/api/generate')) { calls.push('unload'); return { ok: true }; }
    const m = b.messages[0];
    if (!m.images) return { ok: true, json: async () => ({ message: { content: '"a small house"' } }) };
    const bad = m.content.includes('a small kiosk') && kioskChecks++ === 0;
    return { ok: true, json: async () => ({ message: { content: JSON.stringify(bad ? { ok: false, reason: 'letters on the roof' } : { ok: true }) } }) };
  };
  const batch = await loadBatch(jobsFile);
  const said = [];
  comfy.release = async () => calls.push('release');
  const sum = await runImageBatch(batch, { comfy, fetchImpl, onProgress: (t) => said.push(t) });
  assert.ok(said.includes('Bilder: Prompts kürzen 1/1') && said.some((t) => /^Bild 1\/4: haus_1$/.test(t)) && said.some((t) => /^Bilder prüfen 1\/\d+/.test(t)), `progress is told: ${said.slice(0, 4)}`);
  assert.ok(said.some((t) => /noch ~\d+ min/.test(t)), 'with the time left once pictures have a speed');
  assert.equal(said.at(-1), '', 'and cleared at the end');
  assert.equal(calls.at(-1) === 'release' || calls.includes('release'), true, 'the card goes back at the end');
  assert.match(sum, /4 checked ok/);
  assert.match(sum, /Done/);

  const prompts = JSON.parse(fs.readFileSync(path.join(dir, 'prompts_flux.json'), 'utf8'));
  assert.deepEqual(prompts, { haus_1: 'a small house' }, 'only the long prompt is shortened, quotes trimmed');
  const prog = JSON.parse(fs.readFileSync(path.join(dir, 'fortschritt.json'), 'utf8'));
  assert.ok(Object.values(prog).every((p) => p.status === 'geprüft'));
  assert.equal(prog.haus_1.seed, prog.haus_2.seed, 'stages share the family seed');
  assert.equal(prog.kiosk.tries, 1);
  assert.equal(prog.kiosk.seed, familySeed('kiosk') + 1000, 'a failed picture is made again with another seed');
  assert.ok(fs.existsSync(path.join(dir, 'roh', 'haus_2.png')));

  const texts = made.map((w) => w[4].inputs.text);
  assert.equal(texts[0], 'a small house, iso style', 'shortened prompt + style');
  assert.ok(texts.includes('a page, eye level'), 'a style rule picks its own style');
  const h2 = made.find((w) => w[4].inputs.text.startsWith('a bigger house'));
  assert.equal(h2[10].inputs.image, 'jarvis_haus_1.png', 'stage 2 starts from stage 1');
  assert.ok(made.indexOf(h2) > made.findIndex((w) => w[4].inputs.text.startsWith('a small house')), 'only after stage 1 passed');
  assert.deepEqual([h2[6].inputs.width, h2[6].inputs.height].filter(Boolean), [], 'img2img: no empty latent');
  assert.deepEqual([made[0][6].inputs.width, made[0][6].inputs.height], [1536, 1088]);
  assert.ok(calls.includes('free') && calls.includes('unload') && calls.includes('hold'), 'the card goes from FLUX to the checker and back');

  // Again: nothing to do, nothing made.
  const n = made.length;
  assert.match(await runImageBatch(await loadBatch(jobsFile), { comfy, fetchImpl }), /Done/);
  assert.equal(made.length, n);

  // A picture that keeps failing ends on the rework list; one starting from it waits.
  fs.rmSync(path.join(dir, 'fortschritt.json'));
  const never = async (u, o) => (u.endsWith('/api/generate') ? { ok: true } : JSON.parse(o.body).messages[0].images
    ? { ok: true, json: async () => ({ message: { content: '{"ok": false, "reason": "people"}' } }) }
    : { ok: true, json: async () => ({ message: { content: 'x' } }) });
  const s2 = await runImageBatch(await loadBatch(jobsFile), { comfy, fetchImpl: never });
  const p2 = JSON.parse(fs.readFileSync(path.join(dir, 'fortschritt.json'), 'utf8'));
  assert.equal(p2.haus_1.status, 'nacharbeit');
  assert.equal(p2.haus_1.tries, TRIES);
  assert.equal(p2.haus_2.status, 'offen');
  assert.match(fs.readFileSync(path.join(dir, 'offen_nacharbeit.txt'), 'utf8'), /haus_1: people[\s\S]*haus_2: wartet auf haus_1/);
  assert.match(s2, /1 wait on a picture/);
  assert.match(s2, /Done/);

  // Out of time: it stops and says to call again; the next call carries on.
  fs.rmSync(path.join(dir, 'fortschritt.json'));
  let t = 0;
  const s3 = await runImageBatch(await loadBatch(jobsFile), { comfy, fetchImpl, now: () => (t += 60_000), budgetMs: 150_000 });
  assert.match(s3, /call make_images again/);
  assert.match(await runImageBatch(await loadBatch(jobsFile), { comfy, fetchImpl }), /Done/);
  // Stopped (the user, or the tool's own signal): it stops after the picture in hand and can carry on later.
  fs.rmSync(path.join(dir, 'fortschritt.json'));
  const stop = new AbortController(); stop.abort();
  assert.match(await runImageBatch(await loadBatch(jobsFile), { comfy, fetchImpl, signal: stop.signal }), /call make_images again/);

  // Bad jobs files say what's wrong.
  const bad = (spec) => { fs.writeFileSync(jobsFile, JSON.stringify(spec)); return loadBatch(jobsFile); };
  await assert.rejects(bad({ items: [] }), /needs "items"/);
  await assert.rejects(bad({ items: [{ id: 'a', prompt: 'x' }, { id: 'a', prompt: 'y' }] }), /a twice/);
  await assert.rejects(bad({ items: [{ id: 'a', prompt: 'x', start_image: '@b' }] }), /@b, which is not in the list/);
  await assert.rejects(bad({ items: [{ id: 'i', prompt: 'x', filename: 'shop.png' }, { id: 's', prompt: 'y', filename: 'shop.jpg' }] }), /i and s would both be saved as shop\.png/);
  assert.equal((await bad({ items: [{ id: 'a', prompt: 'x', filename: 'a.jpg' }] })).jobs[0].out, path.join(dir, 'a.png'), 'a .jpg asset is made as .png');
  // Without a model: no shortening, no checks, made is done.
  fs.rmSync(path.join(dir, 'fortschritt.json'));
  fs.writeFileSync(jobsFile, JSON.stringify({ items: [{ id: 'a', prompt: 'x' }, { id: 'b', prompt: 'y', start_image: '@a' }] }));
  assert.match(await runImageBatch(await loadBatch(jobsFile), { comfy, fetchImpl: async () => { throw new Error('no ollama'); } }), /2 made[\s\S]*Done/);
} finally { fs.rmSync(dir, { recursive: true, force: true }); }

console.log('imagebatch tests: passed');
