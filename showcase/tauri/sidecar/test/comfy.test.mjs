// Local pictures through ComfyUI: the FLUX workflow, starting it when it's down, and fetching the PNG. Run: node test/comfy.test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { FLUX, createComfy, createGpuPause, findComfy, fluxWorkflow, launchScript, snap16, withSaveImage } from '../comfy.mjs';
import { createTools } from '../tools.mjs';

const w = fluxWorkflow({ prompt: 'Stadion bei Nacht', width: 1530, height: 1000, seed: 7 });
assert.equal(w[1].inputs.unet_name, FLUX.unet);
assert.equal(w[2].inputs.type, 'flux');
assert.equal(w[4].inputs.text, 'Stadion bei Nacht');
assert.deepEqual([w[6].inputs.width, w[6].inputs.height], [1536, 1008], 'sizes snap to multiples of 16');
assert.deepEqual([w[7].inputs.steps, w[7].inputs.cfg], [4, 1], 'schnell: 4 steps, no guidance');
assert.deepEqual(w[9], { class_type: 'SaveImage', inputs: { images: ['8', 0], filename_prefix: 'jarvis' } }, 'SaveImage hangs off VAEDecode');
assert.equal(w[8].class_type, 'VAEDecode');
assert.equal(fluxWorkflow({ prompt: 'x', prefix: 'mine' })[9].inputs.filename_prefix, 'mine');
assert.equal(snap16(99999, 1024), 2048);
assert.equal(snap16('x', 1024), 1024);
assert.equal(findComfy(['C:\\nope'], () => false), null);
assert.equal(findComfy(['C:\\c'], () => true), 'C:\\c');

// Down at first: it's started (hidden, local only), then the picture is queued, polled and fetched.
let alive = false, spawned = null;
const calls = [];
const fetchImpl = async (u, o = {}) => {
  calls.push([o.method ?? 'GET', u.replace('http://127.0.0.1:8188', '')]);
  if (u.endsWith('/system_stats')) return { ok: alive };
  if (u.endsWith('/prompt')) { const b = JSON.parse(o.body); assert.equal(b.prompt[4].inputs.text, 'ein Ball'); return { ok: true, json: async () => ({ prompt_id: 'p1' }) }; }
  if (u.includes('/history/p1')) return { json: async () => ({ p1: { status: { status_str: 'success' }, outputs: { 9: { images: [{ filename: 'jarvis_0001.png', subfolder: '', type: 'output' }] } } } }) };
  if (u.includes('/view?')) { assert.match(u, /filename=jarvis_0001\.png/); return { ok: true, arrayBuffer: async () => new Uint8Array([137, 80, 78, 71]).buffer }; }
  throw new Error(`unexpected ${u}`);
};
const spawnImpl = (exe, args, opts) => { spawned = { exe, args, opts }; alive = true; return { unref() {} }; };
const comfy = createComfy({ dir: 'D:\\C', fetchImpl, spawnImpl, sleep: async () => {} });
const png = await comfy.generate({ prompt: 'ein Ball', width: 512, height: 512 });
assert.deepEqual([...png], [137, 80, 78, 71]);
assert.match(spawned.exe, /python_embeded[\\/]python\.exe$/);
assert.ok(spawned.args.includes('127.0.0.1') && spawned.opts.windowsHide, 'local only, no window');

// Not installed: a plain error instead of a hang.
const none = createComfy({ dir: null, fetchImpl: async () => ({ ok: false }), spawnImpl, sleep: async () => {} });
if (!findComfy()) await assert.rejects(none.generate({ prompt: 'x' }), /not installed/);
// A workflow ComfyUI rejects: its reason comes back.
const bad = createComfy({ dir: 'D:\\C', fetchImpl: async (u) => (u.endsWith('/system_stats') ? { ok: true } : { ok: false, json: async () => ({ error: { message: 'unet missing' } }) }), sleep: async () => {} });
await assert.rejects(bad.generate({ prompt: 'x' }), /unet missing/);
// Jarvis' own graph: a missing SaveImage is hung off the last VAEDecode, a prefix filled in, nonsense refused.
const own = { 1: { class_type: 'CheckpointLoaderSimple', inputs: {} }, 7: { class_type: 'VAEDecode', inputs: { samples: ['3', 0], vae: ['1', 2] } } };
assert.deepEqual(withSaveImage(own)[8], { class_type: 'SaveImage', inputs: { images: ['7', 0], filename_prefix: 'jarvis' } });
assert.equal(own[8], undefined, 'the given graph is left alone');
assert.equal(withSaveImage({ ...own, 9: { class_type: 'SaveImage', inputs: { images: ['7', 0] } } })[9].inputs.filename_prefix, 'jarvis');
assert.throws(() => withSaveImage({ 1: { class_type: 'KSampler', inputs: {} } }), /no VAEDecode/);
assert.throws(() => withSaveImage({ 1: 'x' }), /API format/);
let posted = null;
const mine = createComfy({ dir: 'D:\\C', sleep: async () => {}, fetchImpl: async (u, o = {}) => (u.endsWith('/system_stats') ? { ok: true } : u.endsWith('/prompt') ? (posted = JSON.parse(o.body).prompt, { ok: true, json: async () => ({ prompt_id: 'q' }) }) : u.includes('/history/') ? { json: async () => ({ q: { outputs: { 8: { images: [{ filename: 'a.png' }] } } } }) } : { ok: true, arrayBuffer: async () => new ArrayBuffer(1) }) });
await mine.generate({ workflow: own });
assert.equal(posted[8].class_type, 'SaveImage', 'the own graph is what gets queued');
// The make_image tool: saves the PNG where asked (a new file needs no yes), only .png, and not with actions off.
const dir = fs.mkdtempSync(path.join(os.homedir(), 'jarvis-img-'));
try {
  let allow = true;
  const fake = { generate: async ({ prompt }) => Buffer.from(`PNG:${prompt}`) };
  const { tools } = createTools({ allowActions: () => allow, ui: () => {}, ask: async () => null, openUrl() {}, onCommitments() {}, showList() {}, fmtWhen: String, commitmentsText: () => '', userName: 'Ken', workdir: dir, own: dir, comfy: fake });
  const make = tools.find((t) => t.name === 'make_image');
  const out = path.join(dir, 'files', 'stadion.png');
  assert.match(await make.execute({ prompt: 'a stadium at night', path: out }, {}), /Saved the picture/);
  assert.equal(fs.readFileSync(out, 'utf8'), 'PNG:a stadium at night');
  await assert.rejects(make.execute({ prompt: 'a ball', path: path.join(dir, 'x.jpg') }, {}), /\.png/);
  // An own workflow comes as JSON text (an object parameter breaks Gemini) and reaches ComfyUI as the graph.
  const seen = [];
  const { tools: t2 } = createTools({ allowActions: () => true, ui: () => {}, ask: async () => null, openUrl() {}, onCommitments() {}, showList() {}, fmtWhen: String, commitmentsText: () => '', userName: 'Ken', workdir: dir, own: dir, comfy: { generate: async (a) => { seen.push(a.workflow); return Buffer.from('p'); } } });
  const make2 = t2.find((t) => t.name === 'make_image');
  await make2.execute({ path: path.join(dir, 'w.png'), workflow: '{"8":{"class_type":"VAEDecode","inputs":{}}}' }, {});
  assert.equal(seen[0][8].class_type, 'VAEDecode');
  await assert.rejects(make2.execute({ path: path.join(dir, 'w2.png'), workflow: '{nope' }, {}), /not valid JSON/);
  // make_images: a jobs file in, a short summary out, the pictures where it says (no model: made, not checked).
  const batch = tools.find((t) => t.name === 'make_images');
  fs.writeFileSync(path.join(dir, 'jobs.json'), JSON.stringify({ out_dir: 'roh', items: [{ id: 'ball', prompt: 'a red ball', filename: 'ball.png' }] }));
  assert.match(await batch.execute({ jobs: path.join(dir, 'jobs.json') }, {}), /1 made[\s\S]*Done/);
  assert.match(fs.readFileSync(path.join(dir, 'roh', 'ball.png'), 'utf8'), /^PNG:/);
  fs.writeFileSync(path.join(dir, 'jobs2.json'), JSON.stringify({ items: [{ id: 'k', prompt: 'x', path: path.join(os.homedir(), '.ssh', 'k.png') }] }));
  await assert.rejects(batch.execute({ jobs: path.join(dir, 'jobs2.json') }, {}), /Blocked for safety/);
  allow = false;
  await assert.rejects(batch.execute({ jobs: path.join(dir, 'jobs.json') }, {}));
  await assert.rejects(make.execute({ prompt: 'a ball', path: path.join(dir, 'y.png') }, {}));
  assert.ok(!fs.existsSync(path.join(dir, 'y.png')), 'nothing saved with actions off');
} finally { fs.rmSync(dir, { recursive: true, force: true }); }
// Bonsai paused for pictures: closed once (its console by its own title, then the server), kept paused while pictures
// run, and started again by its own script after the quiet spell. Nothing happens when no local model is running.
{
  const tmp = fs.mkdtempSync(path.join(os.homedir(), 'jarvis-gpu-'));
  try {
    fs.mkdirSync(path.join(tmp, 'server'));
    fs.writeFileSync(path.join(tmp, 'start-bonsai.cmd'), '@echo off');
    let T = 1000, server = path.join(tmp, 'server', 'llama-server.exe');
    const ran = [], launched = [];
    const run = async (cmd, args) => { ran.push([cmd, ...args].join(' ')); return cmd === 'powershell.exe' ? server : ''; };
    const p = createGpuPause({ marker: path.join(tmp, 'gpu.json'), idleMs: 120_000, now: () => T, win: true, run, launch: (s) => launched.push(s), sleep: async () => {} });
    await p.stop();
    assert.ok(ran.some((r) => r.startsWith('taskkill.exe /F /IM llama-server.exe')), 'the server is closed');
    assert.ok(ran.some((r) => r.includes('IMAGENAME eq cmd.exe') && r.includes('WINDOWTITLE eq Bonsai 2.5*')), 'only its own console window');
    assert.ok(p.paused());
    ran.length = 0;
    T += 60_000; await p.stop();
    assert.ok(!ran.some((r) => r.startsWith('powershell')), 'already paused: no slow lookup again');
    assert.ok(ran.some((r) => r.startsWith('taskkill.exe /F /IM llama-server.exe')), 'but closed again, in case it was started by hand meanwhile');
    assert.ok(p.paused());
    T += 100_000; assert.ok(!p.due(), 'a picture a minute ago: still busy');
    T += 30_000; assert.ok(p.due(), 'quiet for two minutes: time to come back');
    p.resume();
    assert.deepEqual(launched, [path.join(tmp, 'start-bonsai.cmd')], 'started again by its own script');
    assert.ok(!p.paused() && !p.due());
    server = ''; ran.length = 0;
    await p.stop();
    assert.ok(!ran.some((r) => r.startsWith('taskkill')) && !p.paused(), 'no local model running: nothing to pause');
    // generate() pauses first and touches while busy.
    const calls = [];
    const fakePause = { stop: async () => calls.push('stop'), touch: () => calls.push('touch'), resume: () => calls.push('resume') };
    const c = createComfy({ dir: 'D:\C', pause: fakePause, sleep: async () => {}, fetchImpl: async (u) => (u.endsWith('/system_stats') ? { ok: true } : u.endsWith('/prompt') ? { ok: true, json: async () => ({ prompt_id: 'q' }) } : u.includes('/history/') ? { json: async () => ({ q: { outputs: { 9: { images: [{ filename: 'a.png' }] } } } }) } : { ok: true, arrayBuffer: async () => new ArrayBuffer(1) }) });
    await c.generate({ prompt: 'x' });
    assert.equal(calls[0], 'stop', 'the chat model is paused before the picture');
    assert.ok(calls.includes('touch'));
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
}
// The local model's start script runs hidden, its `pause` fed from nul (no console left behind), once per 90 s.
{
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'jarvis-launch-')), lock = path.join(tmp, 'start.lock'), calls = [];
  try {
    const spawnImpl = (cmd, args, opts) => { calls.push({ cmd, args, opts }); return { unref() {} }; };
    assert.equal(launchScript('D:\\Bonsai\\start bonsai.cmd', { lock, log: 'L.txt', spawnImpl }), true);
    const [{ cmd, args, opts }] = calls;
    assert.equal(cmd, 'powershell.exe');
    assert.match(args.at(-1), /Start-Process -FilePath cmd\.exe -WindowStyle Hidden/);
    assert.match(args.at(-1), /< nul/);
    assert.equal(opts.windowsHide, true);
    assert.equal(opts.env.JARVIS_START_SCRIPT, 'D:\\Bonsai\\start bonsai.cmd', 'the path goes in unquoted, through the environment');
    assert.equal(launchScript('D:\\Bonsai\\start bonsai.cmd', { lock, spawnImpl }), false, 'not twice within 90 s');
    assert.equal(calls.length, 1);
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
}
console.log('comfy tests: passed');
