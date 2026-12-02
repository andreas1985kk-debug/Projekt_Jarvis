// Contract & integration tests for the In-Process A2A-Bus and localhost JSON-RPC/SSE adapter.
import assert from 'node:assert/strict';
import * as a2a from '../a2a-bus.mjs';

const { createA2ABus } = a2a;
assert.equal(typeof createA2ABus, 'function');

const bus = createA2ABus({ limits: { maxConcurrent: 4 } });
assert.throws(() => bus.registerAgent({ card: { id: 'INVALID ID' }, execute: async () => ({}) }));

const events = [];
for (const name of ['task.dispatched', 'task.progress', 'task.checkpoint', 'task.handoff', 'task.finished']) {
  bus.on(name, (payload) => events.push({ name, payload }));
}

let attempt = 0;
bus.registerAgent({
  card: { id: 'claude', label: 'Claude Code', capabilities: ['code', 'review'], localOnly: false, costPer1kEur: { input: 0.003, output: 0.015 }, health: 'green' },
  async execute(task, { onProgress, onCheckpoint, signal }) {
    assert.equal(task.state, 'running');
    assert.ok(signal instanceof AbortSignal);
    onProgress({ step: 'analyze', tokensPct: 35, files: ['a.mjs'] });
    onCheckpoint({ completedSteps: ['read'], nextStep: 'edit', entryPoint: { file: 'a.mjs', symbol: 'run', line: 1 } });
    if (task.cardId === 'TASK-002' && attempt++ === 0) return { status: 'handoff_requested', mode: 'graceful', reason: 'context_80pct' };
    if (task.cardId === 'TASK-003') {
      await new Promise((r) => (signal.aborted ? r() : signal.addEventListener('abort', r, { once: true })));
      return { status: 'cancelled' };
    }
    return { status: 'completed', summary: 'done' };
  },
});

bus.registerAgent({
  card: { id: 'codex', label: 'Codex', capabilities: ['code'], localOnly: false, costPer1kEur: { input: 0.002, output: 0.01 }, health: 'green' },
  async execute() { return { status: 'completed', summary: 'handoff-done' }; },
});

assert.deepEqual(bus.listAgents().map((a) => a.id), ['claude', 'codex']);

const t1 = await bus.dispatchTask({ card: { id: 'TASK-001', assignedChain: ['claude', 'codex'] }, worktreePath: '/tmp/wt1', agentId: 'claude' });
assert.equal(t1.state, 'completed');
assert.ok(events.some((e) => e.name === 'task.dispatched' && e.payload.cardId === 'TASK-001'));
assert.ok(events.some((e) => e.name === 'task.progress'));
assert.ok(events.some((e) => e.name === 'task.checkpoint'));
assert.ok(events.some((e) => e.name === 'task.finished' && e.payload.cardId === 'TASK-001'));

const t2 = await bus.dispatchTask({ card: { id: 'TASK-002', assignedChain: ['claude', 'codex'] }, worktreePath: '/tmp/wt2', agentId: 'claude' });
assert.equal(t2.state, 'completed');
assert.equal(t2.agentId, 'codex');
assert.ok(events.some((e) => e.name === 'task.handoff' && e.payload.fromAgent === 'claude' && e.payload.toAgent === 'codex'));

const ac = new AbortController();
const p3 = bus.dispatchTask({ card: { id: 'TASK-003', assignedChain: ['claude'] }, worktreePath: '/tmp/wt3', agentId: 'claude', signal: ac.signal });
setTimeout(() => ac.abort(), 10);
assert.equal((await p3).state, 'cancelled');

const rpcList = await bus.handleJsonRpc({ jsonrpc: '2.0', id: 1, method: 'agent.list', params: {} });
assert.equal(rpcList.id, 1);
assert.equal(rpcList.result.length, 2);

let dispatchedRpcId = null;
bus.on('task.dispatched', (p) => { if (p.cardId === 'TASK-003') dispatchedRpcId = p.taskId; });
const rpcDispP = bus.handleJsonRpc({ jsonrpc: '2.0', id: 2, method: 'task.dispatch', params: { card: { id: 'TASK-003', assignedChain: ['claude'] }, worktreePath: '/tmp/wt3b', agentId: 'claude' } });
await new Promise((r) => setTimeout(r, 15));
assert.ok(dispatchedRpcId);
const rpcCancel = await bus.handleJsonRpc({ jsonrpc: '2.0', id: 3, method: 'task.cancel', params: { taskId: dispatchedRpcId } });
assert.equal(rpcCancel.id, 3);
assert.ok(!rpcCancel.error);
assert.ok((await rpcDispP).result);

const rpcUnknown = await bus.handleJsonRpc({ jsonrpc: '2.0', id: 4, method: 'unknown.method', params: {} });
assert.ok(rpcUnknown.error);

const fmtSse = a2a.formatSseEvent || bus.formatSseEvent;
if (typeof fmtSse === 'function') {
  assert.match(fmtSse('task.progress', { taskId: 't1', step: 'edit' }), /^event: task\.progress\ndata: \{.*"taskId":"t1".*\}\n\n$/s);
}

await assert.rejects(() => bus.startLocalServer({ host: '0.0.0.0', port: 0 }));
try {
  const srv = await bus.startLocalServer({ host: '127.0.0.1', port: 0 });
  try {
    const base = srv.url || `http://127.0.0.1:${srv.port}`;
    const res = await fetch(`${base}/`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 9, method: 'agent.list' }) });
    assert.equal(res.status, 200);
    assert.equal((await res.json()).result.length, 2);
    // A web page (Origin set), a no-preflight text/plain post and an oversized body are all refused.
    const rpc = JSON.stringify({ jsonrpc: '2.0', id: 10, method: 'agent.list' });
    assert.equal((await fetch(`${base}/`, { method: 'POST', headers: { 'content-type': 'application/json', origin: 'https://evil.example' }, body: rpc })).status, 403);
    assert.equal((await fetch(`${base}/`, { method: 'POST', headers: { 'content-type': 'text/plain' }, body: rpc })).status, 415);
    assert.equal((await fetch(`${base}/events`, { headers: { origin: 'https://evil.example' } })).status, 403);
    const big = await fetch(`${base}/`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: 'x'.repeat(1024 * 1024 + 10) }).catch((e) => e);
    assert.ok(big instanceof Error || big.status === 413, 'oversized body refused');
    const sseAc = new AbortController();
    const sseRes = await fetch(`${base}/events`, { signal: sseAc.signal });
    assert.equal(sseRes.status, 200);
    assert.match(sseRes.headers.get('content-type') || '', /text\/event-stream/);
    sseAc.abort();
  } finally {
    await (srv.close ? srv.close() : new Promise((r) => srv.server?.close(r)));
  }
} catch (err) {
  const code = err?.code || err?.cause?.code;
  if (code !== 'EACCES' && code !== 'EPERM') throw err;
  console.log(`a2a-bus live socket test skipped (${code}); handleJsonRpc & SSE formatter verified`);
}

console.log('a2a-bus tests: passed');
