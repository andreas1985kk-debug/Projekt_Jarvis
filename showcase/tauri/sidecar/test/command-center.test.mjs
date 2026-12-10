// UI-State & Bus-Bridge tests for Command Center Graph World & Kanban (`T029`).
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { applyBusEventToGraph, computeRadialPositions, effectiveNodeHealth } from '../../../jarvis/command-graph.js';
import { KANBAN_COLUMNS, buildBoardCommand, buildCardViewModel, groupCardsByStatus } from '../../../jarvis/command-kanban.js';
{ // A background agent's card (live): no blocked banner, no approve, flagged so it isn't draggable.
  const vm = buildCardViewModel({ id: 'Agent 3', title: 'x', status: 'blocked', live: true });
  assert.equal(vm.isBlocked, false); assert.equal(vm.live, true);
  assert.equal(buildCardViewModel({ id: 'Agent 4', title: 'y', status: 'review', live: true }).canApprove, false);
  assert.deepEqual(buildBoardCommand('hide', { id: 'TASK-001' }), { type: 'board_pass', id: 'TASK-001', to: 'done' }, '✕ hides a card');
  assert.equal(buildCardViewModel({ id: 'Agent 5', status: 'in_progress', live: true, mine: true }).canStop, true, 'a working Jarvis agent can be stopped');
  assert.equal(buildCardViewModel({ id: 'Claude 1', status: 'in_progress', live: true }).canStop, false, 'a Claude Code session is not stopped from here');
  assert.deepEqual(buildBoardCommand('pass', { id: 'Agent 4' }, { to: 'antigravity' }), { type: 'board_pass', id: 'Agent 4', to: 'antigravity' }, 'Übergeben an… sends board_pass');
}
import { buildMediaPlaylist } from '../../../jarvis/command-media.js';
import { auditModuleSizes } from '../repo-map.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const jarvisUi = path.resolve(here, '../../../jarvis');

// 1. HTML slots present
const html = fs.readFileSync(path.join(jarvisUi, 'command-center.html'), 'utf8');
for (const marker of ['id="graph-panel"', 'id="graph-stage"', 'id="node-inspector"', 'id="kanban-panel"', 'id="kanban-board"', 'id="media-panel"', 'command-graph.js', 'command-kanban.js']) {
  assert.ok(html.includes(marker), `command-center.html missing ${marker}`);
}

// 2. Graph radial layout, Ampel health & live Bus-event traffic
const nodes = [
  { id: 'kanban', kind: 'board', label: 'Kanban', enabled: true, health: 'green' },
  { id: 'claude', kind: 'agent', label: 'Claude', enabled: true, health: 'green' },
  { id: 'notebooklm', kind: 'connector', label: 'NotebookLM', enabled: false, health: 'green' },
  { id: 'gdrive', kind: 'connector', label: 'Drive', enabled: true, health: 'yellow' },
];
assert.equal(effectiveNodeHealth(nodes[2]), 'gray');
assert.equal(effectiveNodeHealth(nodes[3]), 'yellow');
const placed = computeRadialPositions(nodes);
assert.equal(placed.length, 4);
assert.ok(placed.every((p) => Number.isFinite(p.x) && Number.isFinite(p.y)));

const s1 = applyBusEventToGraph({ nodes, activeLink: null }, 'task.dispatched', { cardId: 'TASK-001', agentId: 'claude' });
assert.deepEqual(s1.activeLink, { from: 'kanban', to: 'claude' });
assert.equal(s1.nodes.find((n) => n.id === 'claude').health, 'yellow');

const s2 = applyBusEventToGraph(s1, 'task.handoff', { cardId: 'TASK-001', fromAgent: 'claude', toAgent: 'codex', reason: 'context_80pct' });
assert.deepEqual(s2.activeLink, { from: 'claude', to: 'codex' });

// 3. Kanban grouping, Blocked banner, red test-diff highlights & human approve payload
const blockedCard = { id: 'TASK-001', title: 'Lock fix', status: 'blocked', activeAgent: 'claude', verify: { attempts: 3, maxRetries: 3, changedTestFiles: [] } };
const reviewCard = { id: 'TASK-002', title: 'Bus UI', status: 'review', activeAgent: 'codex', verify: { attempts: 0, maxRetries: 3, changedTestFiles: ['test/kanban.test.mjs'] } };
const buckets = groupCardsByStatus([blockedCard, reviewCard]);
assert.deepEqual(Object.keys(buckets), KANBAN_COLUMNS);
assert.equal(buckets.blocked.length, 1);
assert.equal(buckets.review.length, 1);

const vmBlocked = buildCardViewModel(blockedCard);
assert.equal(vmBlocked.isBlocked, true);
assert.match(vmBlocked.escalationText, /3\/3/);

const vmReview = buildCardViewModel(reviewCard);
assert.equal(vmReview.isTestDiffAlert, true);
assert.equal(vmReview.canApprove, true);
assert.deepEqual(buildBoardCommand('approve', reviewCard), { type: 'board_approve', id: 'TASK-002', actor: 'user_click' });
assert.deepEqual(buildBoardCommand('handoff', blockedCard), { type: 'board_handoff', id: 'TASK-001', reason: 'manual_drag', toAgent: null });

// 4. Media playlist filter & UI modules <=180 core-line modularity budget
const playlist = buildMediaPlaylist([
  { path: '_research/2026-12-01-x/note.md' },
  { path: '_research/2026-12-01-x/briefing.mp3', title: 'Briefing' },
  { path: '_research/2026-12-01-x/overview.mp4', title: 'Overview' },
]);
assert.deepEqual(playlist.map((p) => [p.title, p.kind]), [['Briefing', 'audio'], ['Overview', 'video']]);
const uiAudit = auditModuleSizes([path.join(jarvisUi, 'command-graph.js'), path.join(jarvisUi, 'command-kanban.js'), path.join(jarvisUi, 'command-media.js')]);
assert.equal(uiAudit.ok, true, `UI modules exceeded 180 core lines: ${JSON.stringify(uiAudit.warnings)}`);

console.log('command-center tests: passed');
