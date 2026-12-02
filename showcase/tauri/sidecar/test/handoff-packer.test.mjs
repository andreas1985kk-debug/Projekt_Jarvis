// Unit tests for two-stage HandoffPacker (handoff-packer.mjs). Run: node test/handoff-packer.test.mjs
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  buildEmergencyHandoff,
  createHandoffPacket,
  renderActiveHandoffMarkdown,
  syncHandoffFiles,
} from '../handoff-packer.mjs';

const graceful = createHandoffPacket({
  mode: 'graceful',
  reason: 'context_80pct',
  contextPct: 82,
  entryPoint: { file: 'src/app.mjs', symbol: 'boot', line: 12 },
  completedSteps: ['added schema'],
  nextStep: 'wire router',
  rejectedApproaches: ['sync exec'],
  openQuestions: ['keep fallback?'],
  gitSnapshot: { statusSummary: 'M src/app.mjs', diffStat: '1 file', lastHunks: '+boot()', terminalTail: 'ok' },
});
assert.equal(graceful.mode, 'graceful');
assert.equal(graceful.reason, 'context_80pct');
assert.equal(graceful.contextPct, 82);
assert.deepEqual(graceful.entryPoint, { file: 'src/app.mjs', symbol: 'boot', line: 12 });
assert.deepEqual(graceful.completedSteps, ['added schema']);
assert.equal(graceful.nextStep, 'wire router');
assert.deepEqual(graceful.rejectedApproaches, ['sync exec']);
assert.deepEqual(graceful.openQuestions, ['keep fallback?']);
assert.equal(graceful.gitSnapshot.terminalTail, 'ok');

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'jarvis-handoff-'));
const git = (args) => execFileSync('git', args, { cwd: tmp, encoding: 'utf8' });

try {
  git(['init']);
  git(['config', 'user.email', 'test@jarvis.local']);
  git(['config', 'user.name', 'Jarvis Test']);
  fs.mkdirSync(path.join(tmp, 'src'), { recursive: true });
  fs.writeFileSync(path.join(tmp, 'src', 'worker.mjs'), 'export function runTask() {\n  return 1;\n}\n');
  fs.writeFileSync(path.join(tmp, 'REPO_MAP.md'), '# REPO_MAP.md\n\n- `src/worker.mjs` (3L) — exports: runTask:1\n');
  fs.writeFileSync(path.join(tmp, 'CLAUDE.md'), '# Claude Rules\nKeep this.\n');
  fs.writeFileSync(path.join(tmp, 'AGENTS.md'), '# Agent Rules\nExisting line.\n');
  git(['add', '.']);
  git(['commit', '-m', 'init']);

  fs.writeFileSync(path.join(tmp, 'src', 'worker.mjs'), 'export function runTask() {\n  return 42;\n}\n');
  const card = {
    id: 'TASK-001',
    title: 'Handoff test card',
    status: 'handoff',
    goal: 'Recover state cleanly',
    activeAgent: 'claude',
    assignedChain: ['claude', 'codex'],
  };

  const emergency = buildEmergencyHandoff({
    worktreePath: tmp,
    card,
    reason: 'crash',
    contextPct: 84,
    completedSteps: ['indexed repo'],
    terminalTail: 'ERR_429 rate limit',
  });
  assert.equal(emergency.mode, 'emergency_deterministic');
  assert.equal(emergency.reason, 'crash');
  assert.equal(emergency.contextPct, 84);
  assert.equal(emergency.entryPoint.file, 'src/worker.mjs');
  assert.ok(emergency.entryPoint.line >= 1);
  assert.deepEqual(emergency.completedSteps, ['indexed repo']);
  assert.match(emergency.gitSnapshot.statusSummary, /src\/worker\.mjs/);
  assert.match(emergency.gitSnapshot.diffStat, /worker\.mjs/);
  assert.match(emergency.gitSnapshot.lastHunks, /return 42/);
  assert.equal(emergency.gitSnapshot.terminalTail, 'ERR_429 rate limit');

  const md = renderActiveHandoffMarkdown(card, emergency);
  assert.match(md, /TASK-001/);
  assert.match(md, /emergency_deterministic/);
  assert.match(md, /src\/worker\.mjs/);

  syncHandoffFiles({ worktreePath: tmp, card, packet: emergency });
  assert.match(fs.readFileSync(path.join(tmp, 'ACTIVE_HANDOFF.md'), 'utf8'), /TASK-001/);

  for (const [file, preserved] of [['CLAUDE.md', '# Claude Rules\nKeep this.'], ['AGENTS.md', '# Agent Rules\nExisting line.']]) {
    const content = fs.readFileSync(path.join(tmp, file), 'utf8');
    assert.ok(content.includes(preserved));
    assert.match(content, /<!-- JARVIS_HANDOFF_START -->[\s\S]*TASK-001[\s\S]*<!-- JARVIS_HANDOFF_END -->/);
  }

  const nextPacket = createHandoffPacket({ ...emergency, mode: 'graceful', reason: 'manual_drag', nextStep: 'finish verify' });
  syncHandoffFiles({ worktreePath: tmp, card, packet: nextPacket });
  const claudeUpdated = fs.readFileSync(path.join(tmp, 'CLAUDE.md'), 'utf8');
  assert.equal(claudeUpdated.match(/<!-- JARVIS_HANDOFF_START -->/g)?.length, 1);
  assert.ok(claudeUpdated.includes('# Claude Rules\nKeep this.'));
  assert.match(claudeUpdated, /finish verify/);
} finally {
  fs.rmSync(tmp, { recursive: true, force: true });
}

console.log('handoff-packer tests: passed');
