// Local pictures: ComfyUI (portable, on this PC) with FLUX.1 schnell as GGUF, driven over its HTTP API on 127.0.0.1.
// Jarvis starts it hidden when a picture is wanted, sends the workflow, fetches the PNG, and after a quiet spell tells
// it to let go of the graphics memory so a local chat model has it back. Nothing leaves the PC.
import { execFile, spawn } from 'node:child_process';
import { closeSync, existsSync, openSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';

export const COMFY_URL = 'http://127.0.0.1:8188';
export const FLUX = { unet: 'flux1-schnell-Q5_K_S.gguf', t5: 't5xxl_fp8_e4m3fn.safetensors', clip: 'clip_l.safetensors', vae: 'ae.safetensors' };
const IDLE_FREE_MS = 2 * 60_000;
const DIRS = [process.env.JARVIS_COMFY_DIR, 'D:\\KI_Projekte\\ComfyUI\\ComfyUI_windows_portable', path.join(process.env.USERPROFILE ?? '', 'ComfyUI_windows_portable')].filter(Boolean);

/** The portable install (the folder with python_embeded and ComfyUI), or null. */
export const findComfy = (dirs = DIRS, exists = existsSync) => dirs.find((d) => exists(path.join(d, 'python_embeded', 'python.exe')) && exists(path.join(d, 'ComfyUI', 'main.py'))) ?? null;

/** Width and height ComfyUI takes: multiples of 16, 256…2048. */
export const snap16 = (n, dflt) => Math.min(2048, Math.max(256, Math.round((Number(n) || dflt) / 16) * 16));

/**
 * The FLUX schnell workflow in ComfyUI's API format: 4 steps, cfg 1, as the model is made for.
 * start: an uploaded picture (upload()) to start from instead of noise (image-to-image), denoise how much it may change.
 */
export function fluxWorkflow({ prompt, width = 1024, height = 1024, seed = 0, prefix = 'jarvis', start = null, denoise = 0.6 }) {
  const w = snap16(width, 1024), h = snap16(height, 1024);
  if (start) {
    const g = fluxWorkflow({ prompt, width, height, seed, prefix });
    const scale = (image) => ({ class_type: 'ImageScale', inputs: { image, upscale_method: 'lanczos', width: w, height: h, crop: 'center' } });
    g[10] = { class_type: 'LoadImage', inputs: { image: start } };
    g[11] = scale(['10', 0]);
    // A transparent start picture is laid on white (its see-through part would turn black, and FLUX keeps that).
    // LoadImage's mask is 1 where it's see-through (an all-0 64×64 one without alpha), scaled the same way as the picture.
    g[12] = { class_type: 'MaskToImage', inputs: { mask: ['10', 1] } };
    g[13] = scale(['12', 0]);
    g[14] = { class_type: 'ImageToMask', inputs: { image: ['13', 0], channel: 'red' } };
    g[15] = { class_type: 'InvertMask', inputs: { mask: ['14', 0] } };
    g[16] = { class_type: 'EmptyImage', inputs: { width: w, height: h, batch_size: 1, color: 0xFFFFFF } };
    g[17] = { class_type: 'ImageCompositeMasked', inputs: { destination: ['16', 0], source: ['11', 0], x: 0, y: 0, resize_source: false, mask: ['15', 0] } };
    g[6] = { class_type: 'VAEEncode', inputs: { pixels: ['17', 0], vae: ['3', 0] } };
    g[7].inputs.denoise = Math.min(1, Math.max(0.05, Number(denoise) || 0.6));
    return g;
  }
  return {
    1: { class_type: 'UnetLoaderGGUF', inputs: { unet_name: FLUX.unet } },
    2: { class_type: 'DualCLIPLoader', inputs: { clip_name1: FLUX.t5, clip_name2: FLUX.clip, type: 'flux' } },
    3: { class_type: 'VAELoader', inputs: { vae_name: FLUX.vae } },
    4: { class_type: 'CLIPTextEncode', inputs: { text: String(prompt), clip: ['2', 0] } },
    5: { class_type: 'CLIPTextEncode', inputs: { text: '', clip: ['2', 0] } },
    6: { class_type: 'EmptySD3LatentImage', inputs: { width: w, height: h, batch_size: 1 } },
    7: { class_type: 'KSampler', inputs: { model: ['1', 0], positive: ['4', 0], negative: ['5', 0], latent_image: ['6', 0], seed: Math.abs(Math.floor(seed)) % 2 ** 48, steps: 4, cfg: 1, sampler_name: 'euler', scheduler: 'simple', denoise: 1 } },
    8: { class_type: 'VAEDecode', inputs: { samples: ['7', 0], vae: ['3', 0] } },
    9: { class_type: 'SaveImage', inputs: { images: ['8', 0], filename_prefix: prefix } },
  };
}

/**
 * A workflow Jarvis built itself (API format: { id: { class_type, inputs } }) made ready to queue: without an image
 * output ComfyUI refuses it, so a SaveImage is hung off the last VAEDecode; one without a filename prefix gets ours.
 */
export function withSaveImage(graph, prefix = 'jarvis') {
  const nodes = Object.entries(graph ?? {});
  if (!nodes.length || nodes.some(([, n]) => typeof n?.class_type !== 'string')) throw new Error('workflow must be ComfyUI API format: { "1": { "class_type": "...", "inputs": {...} }, ... }');
  const out = structuredClone(graph);
  const saves = Object.values(out).filter((n) => n.class_type === 'SaveImage');
  for (const n of saves) n.inputs = { filename_prefix: prefix, ...n.inputs };
  if (saves.length) return out;
  const decode = nodes.filter(([, n]) => /VAEDecode/.test(n.class_type)).at(-1);
  if (!decode) throw new Error('workflow has no VAEDecode node to save the picture from.');
  const id = String(Math.max(0, ...Object.keys(out).map(Number).filter(Number.isFinite)) + 1);
  out[id] = { class_type: 'SaveImage', inputs: { images: [decode[0], 0], filename_prefix: prefix } };
  return out;
}

/**
 * generate({ prompt, width, height, seed, workflow }): workflow, when given, is Jarvis' own graph instead of FLUX → PNG bytes. dir: the portable install (findComfy() when left out).
 * fetchImpl, spawnImpl, sleep and now are for tests.
 */
export function createComfy({ dir = null, url = COMFY_URL, fetchImpl = fetch, spawnImpl = spawn, sleep = (ms) => new Promise((r) => setTimeout(r, ms)), now = () => Date.now(), startMs = 300_000, jobMs = 10 * 60_000, pause = null } = {}) {
  let starting = null, idle = null;
  const up = () => fetchImpl(`${url}/system_stats`, { signal: AbortSignal.timeout(3000) }).then((r) => r.ok, () => false);
  async function ensure() {
    if (await up()) return;
    if (!starting) {
      starting = (async () => {
        const home = dir ?? findComfy();
        if (!home) throw new Error('ComfyUI is not installed (looked in D:\\KI_Projekte\\ComfyUI\\ComfyUI_windows_portable). Install it, or set JARVIS_COMFY_DIR.');
        const child = spawnImpl(path.join(home, 'python_embeded', 'python.exe'), ['-s', path.join('ComfyUI', 'main.py'), '--windows-standalone-build', '--listen', '127.0.0.1', '--port', String(new URL(url).port || 8188)],
          { cwd: home, detached: true, stdio: 'ignore', windowsHide: true });
        child.unref?.();
        const until = now() + startMs;
        while (now() < until) { if (await up()) return; pause?.touch(); await sleep(1500); }
        throw new Error('ComfyUI did not start within 5 minutes.');
      })().finally(() => { starting = null; });
    }
    await starting;
  }
  // After a quiet spell: unload the model so the graphics memory is free for the local chat model again.
  const free = () => fetchImpl(`${url}/free`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ unload_models: true, free_memory: true }) }).catch(() => {});
  // ...and a local chat model paused for the pictures (pause: createGpuPause) comes back.
  // (not while someone still holds the card: hold() keeps the pause fresh, and the sidecar's watch resumes it later)
  const later = () => { clearTimeout(idle); idle = setTimeout(() => { free().then(() => { if (!pause?.due || pause.due()) pause?.resume(); }); }, IDLE_FREE_MS); idle.unref?.(); };
  /** Copies a picture into ComfyUI's input folder (for a LoadImage node) and returns the name it got there. */
  async function upload(file) {
    await ensure();
    const form = new FormData();
    form.append('image', new Blob([readFileSync(file)], { type: 'image/png' }), `jarvis_${path.basename(file)}`);
    form.append('overwrite', 'true');
    const r = await fetchImpl(`${url}/upload/image`, { method: 'POST', body: form });
    const j = await r.json().catch(() => ({}));
    if (!r.ok || !j.name) throw new Error(`ComfyUI would not take the start picture ${path.basename(file)} (${r.status}).`);
    return j.subfolder ? `${j.subfolder}/${j.name}` : j.name;
  }
  async function generate({ prompt, width, height, seed = Math.floor(Math.random() * 2 ** 40), workflow = null }) {
    const graph = workflow ? withSaveImage(workflow) : fluxWorkflow({ prompt, width, height, seed });
    clearTimeout(idle);
    await pause?.stop(); // the whole graphics card for the picture: 15 s instead of minutes
    await ensure();
    const r = await fetchImpl(`${url}/prompt`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ prompt: graph, client_id: 'jarvis' }) });
    const sent = await r.json().catch(() => ({}));
    if (!r.ok || !sent.prompt_id) throw new Error(`ComfyUI refused the picture: ${JSON.stringify(sent.error ?? sent.node_errors ?? sent).slice(0, 300)}`);
    const until = now() + jobMs;
    try {
      while (now() < until) {
        const h = await fetchImpl(`${url}/history/${sent.prompt_id}`).then((x) => x.json(), () => ({}));
        const job = h[sent.prompt_id];
        if (job?.status?.status_str === 'error') throw new Error(`ComfyUI failed: ${JSON.stringify(job.status.messages ?? '').slice(0, 300)}`);
        const img = job && Object.values(job.outputs ?? {}).flatMap((o) => o.images ?? [])[0];
        if (img) {
          const q = new URLSearchParams({ filename: img.filename, subfolder: img.subfolder ?? '', type: img.type ?? 'output' });
          const v = await fetchImpl(`${url}/view?${q}`);
          if (!v.ok) throw new Error(`ComfyUI made the picture but would not hand it over (${v.status}).`);
          return Buffer.from(await v.arrayBuffer());
        }
        pause?.touch(); // still busy: the paused chat model stays paused
        await sleep(1000);
      }
      throw new Error('The picture took longer than 10 minutes.');
    } finally { pause?.touch(); later(); }
  }
  // hold(): the graphics card stays ours (the local chat model stays paused), e.g. while another local model checks pictures.
  // release(): done for now, the card goes back at once (not after the quiet spell): a paused local chat model may be
  // the one that has to answer next.
  const release = async () => { clearTimeout(idle); await free(); pause?.resume(); };
  return { generate, ensure, free, upload, release, hold: () => pause?.stop(), installed: () => !!(dir ?? findComfy()) };
}

/**
 * A local chat model's server (llama-server, as Bonsai runs) needs most of the graphics card, so it is closed while
 * pictures are made and started again by its own start script once they're done. The marker file says it was paused
 * by us and when a picture was last made, so whichever process sees the quiet spell (the sidecar's watch, when an
 * agent's process has ended) brings it back. Windows only; elsewhere and with no server running it does nothing.
 * run(cmd, args) → stdout and launch(script) are for tests.
 */
export const runCmd = (cmd, args) => new Promise((ok) => execFile(cmd, args, { windowsHide: true }, (e, out) => ok(e ? '' : String(out))));
/**
 * Starts a server's start script in a hidden console, detached from Jarvis; its output goes to `log`. Once per 90 s at
 * most, across processes (a lock file): the wake-up after pictures and the start of a down server can fire in the same
 * moment, and two servers loading at once each take the graphics memory the other needs. → true when it started it.
 */
export function launchScript(script, { lock = path.join(os.tmpdir(), 'jarvis-local-server-start.lock'), now = Date.now(),
  log = path.join(os.tmpdir(), 'jarvis-local-server.log'), spawnImpl = spawn } = {}) {
  try { if (now - statSync(lock).mtimeMs < 90_000) return false; rmSync(lock, { force: true }); } catch {}
  try { closeSync(openSync(lock, 'wx')); } catch { return false; } // another process took it just now
  // Hidden, and input from nul: the script's closing `pause` then ends at once instead of leaving a console behind.
  // The paths go in through the environment, so no quoting of them in the command.
  const cmd = `Start-Process -FilePath cmd.exe -WindowStyle Hidden -ArgumentList ('/c ""' + $env:JARVIS_START_SCRIPT + '" < nul > "' + $env:JARVIS_START_LOG + '" 2>&1"')`;
  spawnImpl('powershell.exe', ['-NoProfile', '-NonInteractive', '-WindowStyle', 'Hidden', '-Command', cmd],
    // Not `detached`: a console-less PowerShell started nothing. Start-Process's own child outlives Jarvis anyway.
    { stdio: 'ignore', windowsHide: true, env: { ...process.env, JARVIS_START_SCRIPT: script, JARVIS_START_LOG: log } }).unref();
  return true;
}
/** The running llama-server and the start script beside it (start-bonsai.cmd, one folder up or next to it). → { exe, script } */
export async function serverScript(run = runCmd, exists = existsSync) {
  const exe = (await run('powershell.exe', ['-NoProfile', '-Command', "(Get-CimInstance Win32_Process -Filter \"name='llama-server.exe'\" | Select-Object -First 1).ExecutablePath"])).trim();
  if (!exe) return { exe: '', script: null };
  const script = [path.join(path.dirname(exe), '..', 'start-bonsai.cmd'), path.join(path.dirname(exe), 'start-bonsai.cmd')].map((p) => path.normalize(p)).find((p) => exists(p));
  return { exe, script: script ?? null };
}
export function createGpuPause({ marker, idleMs = IDLE_FREE_MS, now = () => Date.now(), win = process.platform === 'win32',
  run = runCmd, launch = launchScript, sleep = (ms) => new Promise((r) => setTimeout(r, ms)) } = {}) {
  const read = () => { try { return JSON.parse(readFileSync(marker, 'utf8')); } catch { return null; } };
  const write = (m) => { try { writeFileSync(marker, JSON.stringify(m)); } catch {} };
  // Its console window too (it waits on "pause" once the server is gone), then the server itself; true if one was running.
  const close = async () => {
    await run('taskkill.exe', ['/F', '/T', '/FI', 'IMAGENAME eq cmd.exe', '/FI', 'WINDOWTITLE eq Bonsai 2.5*']); // only its own console (start-bonsai.cmd sets that title)
    if (!(await run('taskkill.exe', ['/F', '/IM', 'llama-server.exe']))) return false;
    await sleep(2000); // the driver hands the memory back
    return true;
  };
  async function stop() {
    if (!win) return;
    const m = read();
    // Already paused, but someone may have started it again by hand meanwhile (it then fills the card and the
    // picture hangs): closed again every time, which costs a quick taskkill when it isn't there.
    if (m) { write({ ...m, lastUse: now() }); await close(); return; }
    const { exe, script } = await serverScript(run);
    if (!exe) return; // no local model running: nothing to pause
    write({ script, exe, lastUse: now() }); // first, so nothing that starts a down server (localstart.mjs) brings it back now
    await close();
  }
  const touch = () => { const m = read(); if (m) write({ ...m, lastUse: now() }); };
  function resume() {
    const m = read();
    if (!m) return false;
    try { rmSync(marker, { force: true }); } catch {}
    if (m.script) launch(m.script);
    return !!m.script;
  }
  /** Paused and quiet long enough: time to bring it back. */
  const due = () => { const m = read(); return !!m && now() - (m.lastUse ?? 0) >= idleMs; };
  return { stop, touch, resume, due, paused: () => !!read() };
}
