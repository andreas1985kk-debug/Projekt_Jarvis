// Starting the local model's server when Jarvis is set to it and it's down, with the HUD's 0–4 bars. Run: node test/localstart.test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { launchScript } from '../comfy.mjs';
import { createLocalStarter, healthUrl, startable } from '../localstart.mjs';

assert.equal(healthUrl('http://127.0.0.1:8080/v1'), 'http://127.0.0.1:8080/health');
assert.ok(startable({ custom: true, baseUrl: 'http://127.0.0.1:8080/v1' }));
assert.ok(!startable({ custom: true, baseUrl: 'http://192.168.1.5:8080/v1' }), 'another computer: not ours to start');
assert.ok(!startable({ id: 'ollama', baseUrl: 'http://127.0.0.1:11434/v1' }), 'Ollama has no start script here');
assert.ok(!startable(undefined));

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'localstart-'));
const file = path.join(tmp, 'local-start.json');
const mk = (codes, extra = {}) => {
  let T = 0; const levels = [], launched = [], seen = [];
  const s = createLocalStarter({
    file, win: true, now: () => T, sleep: async (ms) => { T += ms; },
    find: async () => ({ script: 'C:/Bonsai/start-bonsai.cmd' }), launch: (x) => launched.push(x),
    fetchImpl: async (url) => { seen.push(url); const c = codes.length > 1 ? codes.shift() : codes[0]; if (!c) throw new Error('refused'); return { status: c }; },
    onLevel: (n) => levels.push(n), maxMs: 60_000, ...extra,
  });
  return { s, levels, launched, seen };
};

// Running: full bars, and its start script is noted for later.
let t = mk([200]);
assert.equal(await t.s.ensure('http://127.0.0.1:8080/v1'), true);
assert.deepEqual(t.levels, [4]);
assert.deepEqual(t.launched, []);
assert.equal(t.seen[0], 'http://127.0.0.1:8080/health');
assert.equal(JSON.parse(fs.readFileSync(file, 'utf8')).script, 'C:/Bonsai/start-bonsai.cmd');

// Down: started once, bars climb (not answering, loading, most of the usual time), then ready; the load time is kept.
t = mk([0, 0, 503, 503, 503, 503, 503, 503, 503, 503, 503, 503, 503, 503, 503, 503, 503, 503, 503, 503, 503, 503, 200]);
const [a, b] = await Promise.all([t.s.ensure('http://127.0.0.1:8080/v1'), t.s.ensure('http://127.0.0.1:8080/v1')]);
assert.ok(a && b);
assert.deepEqual(t.launched, ['C:/Bonsai/start-bonsai.cmd'], 'two at once start it only once');
assert.deepEqual([...new Set(t.levels)], [1, 2, 3, 4]);
assert.equal(JSON.parse(fs.readFileSync(file, 'utf8')).loadMs, 21_000);

// Closed for pictures: left alone.
t = mk([0]);
assert.equal(await t.s.ensure('http://127.0.0.1:8080/v1', { paused: () => true }), false);
assert.deepEqual(t.launched, []);
assert.deepEqual(t.levels, [0]);

// Never comes up: gives up, bars empty.
t = mk([0]);
assert.equal(await t.s.ensure('http://127.0.0.1:8080/v1'), false);
assert.equal(t.levels.at(-1), 0);

// No script known yet (never seen running): nothing to start.
fs.rmSync(file);
t = mk([0]);
assert.equal(await t.s.ensure('http://127.0.0.1:8080/v1'), false);
assert.deepEqual(t.launched, []);

// Two starters at the same moment (the wake-up after pictures and this): the lock lets only the first one through.
const lock = path.join(tmp, 'start.lock'), spawned = [];
const fake = (...a) => { spawned.push(a); return { unref() {} }; };
assert.equal(launchScript('C:/b.cmd', { lock, spawnImpl: fake }), true);
assert.equal(launchScript('C:/b.cmd', { lock, spawnImpl: fake }), false);
assert.equal(launchScript('C:/b.cmd', { lock, spawnImpl: fake, now: Date.now() + 91_000 }), true, 'a stale lock (91 s) is taken over');
assert.equal(spawned.length, 2);

fs.rmSync(tmp, { recursive: true, force: true });
console.log('localstart ok');
