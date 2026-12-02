// Extensibility & modularity tests (`T022`–`T024`): dynamic AgentCard manifests, ConnectorNode registry, and <=180 core-line check.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createA2ABus } from '../a2a-bus.mjs';
import { createCard, loadCard, transitionCard } from '../kanban.mjs';
import { auditModuleSizes, countCoreLines } from '../repo-map.mjs';

const bus = createA2ABus();
const events = [];
bus.on('connector.updated', (c) => events.push(c));

// 1. Declarative manifest agent loaded at runtime without editing kanban.mjs / sidekick.mjs
bus.loadAgentManifests(
  [{ id: 'deepseek-r2', label: 'DeepSeek R2', capabilities: ['code'], localOnly: false, costPer1kEur: { input: 0.001, output: 0.002 }, health: 'green' }],
  (m) => async (task) => ({ status: 'completed', summary: `${m.id} handled ${task.cardId}` }),
);
assert.ok(bus.listAgents().some((a) => a.id === 'deepseek-r2'));

const boardDir = fs.mkdtempSync(path.join(os.tmpdir(), 'jarvis-ext-'));
try {
  const card = await createCard({
    id: 'TASK-099', title: 'Dynamic Agent Test', goal: 'Run plugin manifest agent',
    acceptanceCriteria: ['Executed via A2A bus'], assignedChain: ['deepseek-r2'], verifyCommands: ['node -v'],
  }, boardDir);
  await transitionCard('TASK-099', 'in_progress', { agentId: 'deepseek-r2' }, boardDir);
  const res = await bus.dispatchTask({ card: await loadCard('TASK-099', boardDir), worktreePath: boardDir });
  assert.equal(res.state, 'completed');
  assert.equal(res.summary, 'deepseek-r2 handled TASK-099');
} finally {
  fs.rmSync(boardDir, { recursive: true, force: true });
}

// 2. ConnectorNode runtime registration & 1-click toggle
const node = bus.registerConnector({
  id: 'github-mcp', kind: 'mcp', label: 'GitHub MCP', enabled: true, health: 'green',
  circuitState: 'closed', statusMessage: 'Connected', quickActions: [{ id: 'refresh', label: 'Refresh' }],
});
assert.equal(node.health, 'green');
const off = await bus.handleJsonRpc({ jsonrpc: '2.0', id: 1, method: 'connector.toggle', params: { id: 'github-mcp', enabled: false } });
assert.equal(off.result.enabled, false);
assert.equal(off.result.health, 'gray');
const on = await bus.handleJsonRpc({ jsonrpc: '2.0', id: 2, method: 'connector.toggle', params: { id: 'github-mcp', enabled: true } });
assert.equal(on.result.health, 'green');
assert.equal((await bus.handleJsonRpc({ jsonrpc: '2.0', id: 3, method: 'connector.list' })).result.length, 1);
assert.equal(events.length, 3);

// 3. Modularity core-line check across Phase 1-3 sidecar modules
const sidecarDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const audit = auditModuleSizes(['repo-map.mjs', 'worktree.mjs', 'context-monitor.mjs', 'handoff-packer.mjs', 'a2a-bus.mjs', 'kanban.mjs'].map((f) => path.join(sidecarDir, f)));
assert.equal(audit.ok, true, `Modules exceeded 180 core lines: ${JSON.stringify(audit.warnings)}`);
assert.equal(countCoreLines('// comment\n\nexport const a = 1;\n/* block\n * line */\nexport const b = 2;\n'), 2);

console.log('extensibility tests: passed');
