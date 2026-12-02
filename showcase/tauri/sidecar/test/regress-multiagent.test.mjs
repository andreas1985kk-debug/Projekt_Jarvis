// End-to-End Multi-Agent Regression Suite (`T040`): Safety, Handoff, Worktree, Circuit, Privacy, Budget & Modularity.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createA2ABus } from '../a2a-bus.mjs';
import { createBudgetGuard } from '../budget.mjs';
import { buildEmergencyHandoff, syncHandoffFiles } from '../handoff-packer.mjs';
import { createCard, listCards, transitionCard } from '../kanban.mjs';
import { GOOGLE_DRIVE_MCP_PRESET } from '../mcp.mjs';
import { createNlmCircuit } from '../nlm-circuit.mjs';
import { routeByPrivacy } from '../privacy-router.mjs';
import { guardScreenCapture } from '../privacy-screen.mjs';
import { auditModuleSizes, writeRepoMap } from '../repo-map.mjs';
import { BLOCK, checkWrite } from '../safety.mjs';
import { mergeDryRun, setupWorktree, teardownWorktree } from '../worktree.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const sidecarDir = path.resolve(here, '..');
const uiDir = path.resolve(sidecarDir, '../../jarvis');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'jarvis-regress-'));
const repoRoot = path.join(tmp, 'repo');
const boardDir = path.join(repoRoot, 'projects', 'board');
const git = (cwd, ...a) => execFileSync('git', a, { cwd, encoding: 'utf8' }).trim();

try {
  // 1. Setup real git repo + REPO_MAP + Kanban card + safety write-lock
  fs.mkdirSync(path.join(repoRoot, 'src'), { recursive: true });
  fs.writeFileSync(path.join(repoRoot, 'src', 'core.mjs'), 'export const v = 1;\n');
  git(repoRoot, 'init', '-b', 'main');
  git(repoRoot, 'config', 'user.email', 'reg@jarvis.local');
  git(repoRoot, 'config', 'user.name', 'Jarvis Reg');
  git(repoRoot, 'add', '.');
  git(repoRoot, 'commit', '-m', 'init');

  const card = await createCard({
    id: 'TASK-777', title: 'Regression check', goal: 'Full integration sanity',
    acceptanceCriteria: ['Worktree & safety verified'], assignedChain: ['claude', 'ollama'], verifyCommands: ['node -v'],
  }, boardDir);
  assert.equal(checkWrite(path.join(boardDir, 'TASK-777.json'), tmp, {
    exists: true, content: JSON.stringify({ ...card, verify: { ...card.verify, commands: ['echo hacked'] } }),
  }).level, BLOCK);

  // 2. Worktree + Emergency Handoff + DryRun + Teardown
  const wt = await setupWorktree({ cardId: 'TASK-777', title: 'Regression', repoRoot });
  fs.writeFileSync(path.join(wt.worktreePath, 'src', 'core.mjs'), 'export const v = 2;\n');
  const pkt = buildEmergencyHandoff({ worktreePath: wt.worktreePath, card, reason: 'crash', terminalTail: 'OOM' });
  syncHandoffFiles({ worktreePath: wt.worktreePath, card, packet: pkt });
  assert.ok(fs.existsSync(path.join(wt.worktreePath, 'ACTIVE_HANDOFF.md')));
  assert.equal((await mergeDryRun({ repoRoot, worktreePath: wt.worktreePath })).clean, true);
  await teardownWorktree({ repoRoot, worktreePath: wt.worktreePath, killWorktreePids: () => {} });
  assert.equal((git(repoRoot, 'worktree', 'list', '--porcelain').match(/^worktree /gm) ?? []).length, 1);

  // 3. A2A Bus + NLM Circuit Breaker + Drive MCP preset
  const bus = createA2ABus();
  const nlm = createNlmCircuit({ timeoutMs: 50, maxFailures: 1, contextDir: repoRoot, researchDir: path.join(tmp, '_research') });
  bus.registerConnector(nlm.toConnectorNode());
  assert.equal(GOOGLE_DRIVE_MCP_PRESET.name, 'gdrive');
  const nlmRes = await nlm.run({ topic: 'Crash', invoke: async () => { throw Object.assign(new Error('403 Forbidden'), { status: 403 }); } });
  assert.equal(nlmRes.fallback, 'secondbrain_web');

  // 4. Dual Privacy Switch & Budget Guard
  const priv = routeByPrivacy('Key sk-secret1234567890abcd', { agents: [{ id: 'claude', localOnly: false }, { id: 'ollama', localOnly: true }] });
  assert.equal(priv.agentId, 'ollama');
  const masked = guardScreenCapture({ app: 'KeePassXC.exe', title: 'Vault' });
  assert.equal(masked.placeholderMode, 'black_frame');
  assert.equal(masked.audioActive, true);

  const budget = createBudgetGuard({ file: path.join(tmp, 'budget.json'), limitEur: 0.01 });
  await budget.recordUsage('claude', { inputTokens: 10000, outputTokens: 1000 }, { input: 0.003, output: 0.015 });
  assert.equal(budget.decideRoute({ preferredAgent: 'claude', isLiveVoice: false }).agentId, 'ollama');
  assert.equal(budget.decideRoute({ preferredAgent: 'gemini', isLiveVoice: true }).allowContinue, true);

  // 5. All Phase 1-7 new Sidecar & UI modules respect <=180 core-line modularity target
  const audit = auditModuleSizes([
    ...['repo-map.mjs', 'worktree.mjs', 'context-monitor.mjs', 'handoff-packer.mjs', 'a2a-bus.mjs', 'kanban.mjs', 'nlm-circuit.mjs', 'privacy-router.mjs', 'privacy-screen.mjs', 'budget.mjs'].map((f) => path.join(sidecarDir, f)),
    ...['command-graph.js', 'command-kanban.js', 'command-media.js'].map((f) => path.join(uiDir, f)),
  ]);
  assert.equal(audit.ok, true, `Modularity exceeded: ${JSON.stringify(audit.warnings)}`);
  assert.equal((await listCards(boardDir)).length, 1);
  assert.ok(writeRepoMap(repoRoot, path.join(tmp, 'REPO_MAP.md')).index.fileCount >= 1);
} finally {
  fs.rmSync(tmp, { recursive: true, force: true });
}

console.log('regress-multiagent tests: passed');
