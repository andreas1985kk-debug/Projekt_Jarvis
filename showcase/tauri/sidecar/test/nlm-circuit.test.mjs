// Circuit-breaker & Google Drive / Second Brain research storage tests (`T030`, `T032`).
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { GOOGLE_DRIVE_MCP_PRESET, toConfig } from '../mcp.mjs';
import { createNlmCircuit } from '../nlm-circuit.mjs';
import { saveResearchBundle } from '../secondbrain.mjs';

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'jarvis-nlm-'));
const ctxDir = path.join(tmp, '_context');
const resDir = path.join(tmp, '_research');
fs.mkdirSync(ctxDir, { recursive: true });
fs.writeFileSync(path.join(ctxDir, 'jarvis-notes.md'), '# Jarvis Notes\nLocal Second Brain summary for fallback.\n');

try {
  // 1. Google Drive OAuth preset check (`mcp.mjs`)
  assert.equal(GOOGLE_DRIVE_MCP_PRESET.name, 'gdrive');
  assert.equal(GOOGLE_DRIVE_MCP_PRESET.oauth?.kind, 'pkce');
  const cfg = toConfig(GOOGLE_DRIVE_MCP_PRESET.name, GOOGLE_DRIVE_MCP_PRESET);
  assert.equal(cfg.enabled, true);

  // 2. Normal closed execution saves under _research/<date>-<topic>/
  const saved = saveResearchBundle({
    researchRoot: resDir,
    date: '2026-12-01',
    topic: 'Voice Architecture',
    noteMarkdown: '# Voice Architecture\nSummary text.',
    mediaFiles: [{ name: 'overview.mp3', data: Buffer.from('ID3fake') }],
  });
  assert.ok(fs.existsSync(saved.notePath));
  assert.match(saved.folder, /2026-12-01-voice-architecture$/);
  assert.ok(fs.existsSync(path.join(saved.folder, 'overview.mp3')));

  const busEvents = [];
  const circuit = createNlmCircuit({
    timeoutMs: 120,
    maxFailures: 1,
    contextDir: ctxDir,
    researchDir: resDir,
    webFallback: async (q) => [{ title: 'Web Hit', url: 'https://example.com', snippet: `Result for ${q}` }],
    onNodeChange: (node) => busEvents.push(node),
  });
  assert.equal(circuit.toConnectorNode().circuitState, 'closed');
  assert.equal(circuit.toConnectorNode().health, 'green');

  const okRes = await circuit.run({
    topic: 'Multi Agent Spec',
    date: '2026-12-01',
    invoke: async () => ({ noteMarkdown: '# Note\nAll good.', mediaFiles: [{ name: 'briefing.mp4', data: Buffer.from('mp4') }] }),
  });
  assert.equal(okRes.ok, true);
  assert.ok(fs.existsSync(okRes.saved.notePath));

  // 3. Simulated expired cookie / auth error opens circuit fast (<5s) & uses Second Brain + web fallback
  const t0 = Date.now();
  const failRes = await circuit.run({
    topic: 'Jarvis',
    invoke: async () => { throw Object.assign(new Error('401 Cookie expired'), { status: 401 }); },
  });
  assert.ok(Date.now() - t0 < 5000);
  assert.equal(failRes.ok, false);
  assert.equal(failRes.fallback, 'secondbrain_web');
  assert.match(failRes.contextNotes[0].excerpt, /Local Second Brain summary/);
  assert.equal(failRes.webResults[0].title, 'Web Hit');
  assert.equal(circuit.toConnectorNode().circuitState, 'open');
  assert.ok(['yellow', 'red'].includes(circuit.toConnectorNode().health));

  // Open circuit short-circuits immediately without invoking broken bridge
  let invokedWhileOpen = false;
  const skipped = await circuit.run({ topic: 'Jarvis', invoke: async () => { invokedWhileOpen = true; return {}; } });
  assert.equal(invokedWhileOpen, false);
  assert.equal(skipped.fallback, 'secondbrain_web');

  // 4. Timeout trips circuit without hanging
  const slowCircuit = createNlmCircuit({ timeoutMs: 40, maxFailures: 1, contextDir: ctxDir, researchDir: resDir });
  const slowOut = await slowCircuit.run({ topic: 'Timeout Test', invoke: () => new Promise((r) => setTimeout(r, 500)) });
  assert.equal(slowOut.ok, false);
  assert.equal(slowCircuit.toConnectorNode().circuitState, 'open');

  // 5. Half-open recovery via renewSession
  const rec = await circuit.renewSession(async () => ({ ok: true }));
  assert.equal(rec.ok, true);
  assert.equal(circuit.toConnectorNode().circuitState, 'closed');
  assert.equal(circuit.toConnectorNode().health, 'green');
  assert.ok(busEvents.length >= 2);
} finally {
  fs.rmSync(tmp, { recursive: true, force: true });
}

console.log('nlm-circuit tests: passed');
