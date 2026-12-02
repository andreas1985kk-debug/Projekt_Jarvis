// Unit tests for the Kanban state machine & verify gate (kanban.mjs). Run: node test/kanban.test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createCard, listCards, loadCard, transitionCard } from '../kanban.mjs';

const boardDir = fs.mkdtempSync(path.join(os.tmpdir(), 'jarvis-kanban-'));
try {
  // ID validation (TASK-XXX)
  await assert.rejects(async () => await createCard({ id: 'INVALID-1', title: 'Bad ID', goal: 'Invalid', acceptanceCriteria: ['Rejected'] }, boardDir));

  // createCard defaults & atomic JSON persistence
  const card1 = await createCard({
    id: 'TASK-001', title: 'Kanban state machine', goal: 'Implement card lifecycle',
    acceptanceCriteria: ['All transitions covered'], assignedChain: ['claude', 'codex', 'gemini'], verifyCommands: ['npm test'],
  }, boardDir);
  assert.equal(card1.id, 'TASK-001');
  assert.equal(card1.status, 'ready');
  assert.equal(card1.verify.immutableByAgent, true);
  assert.equal(card1.verify.maxRetries, 3);
  assert.equal(card1.verify.attempts, 0);
  assert.deepEqual(card1.verify.commands, ['npm test']);

  const cardFile = path.join(boardDir, 'TASK-001.json');
  assert.ok(fs.existsSync(cardFile));
  assert.equal(fs.readdirSync(boardDir).some((n) => n.endsWith('.tmp')), false);
  assert.equal(JSON.parse(fs.readFileSync(cardFile, 'utf8')).id, 'TASK-001');

  // A worktree from the input is ignored (approval deletes it), and ids are checked on every read and write
  const forged = await createCard({ id: 'TASK-900', title: 't', goal: 'g', acceptanceCriteria: ['a'], worktree: { path: os.homedir() } }, boardDir);
  assert.equal(forged.worktree.path, '');
  fs.rmSync(path.join(boardDir, 'TASK-900.json'));
  await assert.rejects(() => loadCard('../../etc/x', boardDir), /Invalid card id/);
  await assert.rejects(() => transitionCard('..\TASK-001', 'in_progress', {}, boardDir), /Invalid card id/);

  // loadCard & listCards
  assert.equal((await loadCard('TASK-001', boardDir)).title, 'Kanban state machine');
  await createCard({
    id: 'TASK-002', title: 'Voice gate check', goal: 'Verify manualSwitch and user_voice',
    acceptanceCriteria: ['Voice approval works'], assignedChain: ['claude', 'codex'], verifyCommands: ['npm test'],
  }, boardDir);
  const cards = await listCards(boardDir);
  assert.deepEqual(cards.map((c) => c.id).sort(), ['TASK-001', 'TASK-002']);

  // ready -> in_progress sets activeAgent
  let cur = await transitionCard('TASK-001', 'in_progress', {}, boardDir);
  assert.equal(cur.status, 'in_progress');
  assert.equal(cur.activeAgent, 'claude');

  // in_progress -> handoff -> in_progress advances assignedChain & stores HandoffPacket
  const handoff = {
    mode: 'emergency_deterministic',
    reason: 'context_80pct',
    contextPct: 84,
    entryPoint: { file: 'kanban.mjs', symbol: 'transitionCard', line: 1 },
    completedSteps: ['created card'],
    nextStep: 'run verify',
    rejectedApproaches: [],
    openQuestions: [],
    gitSnapshot: { statusSummary: 'M kanban.mjs', diffStat: '1 file', lastHunks: '', terminalTail: '' },
  };
  cur = await transitionCard('TASK-001', 'handoff', { handoff }, boardDir);
  assert.equal(cur.status, 'handoff');
  assert.equal(cur.handoff.reason, 'context_80pct');

  cur = await transitionCard('TASK-001', 'in_progress', {}, boardDir);
  assert.equal(cur.status, 'in_progress');
  assert.equal(cur.activeAgent, 'codex');
  assert.equal(cur.handoff.nextStep, 'run verify');

  // in_progress -> verify failures: < 3 returns to in_progress, 3rd (>= 3) -> blocked
  for (let i = 1; i <= 2; i++) {
    cur = await transitionCard('TASK-001', 'verify', { passed: false, errorLog: `fail ${i}` }, boardDir);
    assert.equal(cur.status, 'in_progress');
    assert.equal(cur.verify.attempts, i);
  }
  cur = await transitionCard('TASK-001', 'verify', { passed: false, errorLog: 'fail 3' }, boardDir);
  assert.equal(cur.status, 'blocked');
  assert.equal(cur.verify.attempts, 3);

  // blocked -> in_progress with userHint or manualSwitch
  cur = await transitionCard('TASK-001', 'in_progress', { userHint: 'Check boundary case' }, boardDir);
  assert.equal(cur.status, 'in_progress');

  // verify pass -> merge_dry_run -> conflict returns to in_progress
  cur = await transitionCard('TASK-001', 'verify', { passed: true }, boardDir);
  assert.equal(cur.status, 'merge_dry_run');
  cur = await transitionCard('TASK-001', 'merge_dry_run', { conflict: true }, boardDir);
  assert.equal(cur.status, 'in_progress');

  // verify pass -> merge_dry_run clean -> review (records changedTestFiles via safety.mjs)
  cur = await transitionCard('TASK-001', 'verify', { passed: true }, boardDir);
  assert.equal(cur.status, 'merge_dry_run');
  cur = await transitionCard('TASK-001', 'merge_dry_run', {
    conflict: false,
    changedFiles: ['showcase/tauri/sidecar/kanban.mjs', './showcase/tauri/sidecar/test/kanban.test.mjs'],
  }, boardDir);
  assert.equal(cur.status, 'review');
  assert.deepEqual(cur.verify.changedTestFiles, ['showcase/tauri/sidecar/test/kanban.test.mjs']);

  // review -> done requires user_click | user_voice (rejects missing or 'agent')
  await assert.rejects(async () => await transitionCard('TASK-001', 'done', {}, boardDir));
  await assert.rejects(async () => await transitionCard('TASK-001', 'done', { actor: 'agent' }, boardDir));
  cur = await transitionCard('TASK-001', 'done', { actor: 'user_click' }, boardDir);
  assert.equal(cur.status, 'done');

  // Second card: manualSwitch from blocked + user_voice approval
  await transitionCard('TASK-002', 'in_progress', {}, boardDir);
  for (let i = 0; i < 3; i++) await transitionCard('TASK-002', 'verify', { passed: false }, boardDir);
  cur = await transitionCard('TASK-002', 'in_progress', { manualSwitch: 'codex' }, boardDir);
  assert.equal(cur.status, 'in_progress');
  assert.equal(cur.activeAgent, 'codex');
  await transitionCard('TASK-002', 'verify', { passed: true }, boardDir);
  await transitionCard('TASK-002', 'merge_dry_run', { conflict: false, changedFiles: [] }, boardDir);
  cur = await transitionCard('TASK-002', 'done', { actor: 'user_voice' }, boardDir);
  assert.equal(cur.status, 'done');
} finally {
  fs.rmSync(boardDir, { recursive: true, force: true });
}

console.log('kanban tests: passed');
