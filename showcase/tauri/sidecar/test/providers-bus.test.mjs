// Provider A2A-Bus adapters test (`T020`): Claude, Codex, Gemini, Ollama registered and runnable on A2ABus.
import assert from 'node:assert/strict';
import { createA2ABus } from '../a2a-bus.mjs';
import { createClaudeBusAdapter } from '../claudecode.mjs';
import { createCodexBusAdapter } from '../codex.mjs';
import { createGeminiBusAdapter } from '../gemini.mjs';
import { createLocalBusAdapter } from '../local.mjs';

const bus = createA2ABus();
const fakeStreamAgent = (replyText, events = []) => ({
  setSignal() {},
  async *prompt() {
    for (const ev of events) yield ev;
    yield { type: 'text_delta', text: replyText };
    yield { type: 'turn_end', usage: { inputTokens: 10, outputTokens: 5 } };
  },
});

bus.registerAgent(createClaudeBusAdapter({ factory: () => fakeStreamAgent('claude-ok', [{ type: 'retry', reason: 'rate_limit' }]) }));
bus.registerAgent(createCodexBusAdapter({ factory: () => fakeStreamAgent('codex-ok') }));
bus.registerAgent(createGeminiBusAdapter({
  fetchImpl: async () => new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: 'gemini-ok' }] } }] }), { status: 200 }),
}));
bus.registerAgent(createLocalBusAdapter({
  fetchImpl: async () => new Response(JSON.stringify({ message: { content: 'ollama-ok' } }), { status: 200 }),
}));

assert.deepEqual(bus.listAgents().map((a) => [a.id, a.localOnly]), [
  ['claude', false], ['codex', false], ['gemini', false], ['ollama', true],
]);

// Claude triggers rate_limit -> hands off automatically to Codex!
const resChain = await bus.dispatchTask({ card: { id: 'TASK-010', assignedChain: ['claude', 'codex'] }, worktreePath: '/tmp/wt' });
assert.equal(resChain.state, 'completed');
assert.equal(resChain.agentId, 'codex');
assert.equal(resChain.summary, 'codex-ok');

// Gemini + Ollama direct dispatch
assert.equal((await bus.dispatchTask({ card: { id: 'TASK-011', assignedChain: ['gemini'] }, worktreePath: '/tmp/wt' })).summary, 'gemini-ok');
assert.equal((await bus.dispatchTask({ card: { id: 'TASK-012', assignedChain: ['ollama'] }, worktreePath: '/tmp/wt' })).summary, 'ollama-ok');

// Gemini 429 falls over to Ollama
const bus429 = createA2ABus();
bus429.registerAgent(createGeminiBusAdapter({ fetchImpl: async () => new Response('quota', { status: 429 }) }));
bus429.registerAgent(createLocalBusAdapter({ runner: async () => ({ status: 'completed', summary: 'local-fallback' }) }));
const res429 = await bus429.dispatchTask({ card: { id: 'TASK-013', assignedChain: ['gemini', 'ollama'] }, worktreePath: '/tmp/wt' });
assert.equal(res429.agentId, 'ollama');
assert.equal(res429.summary, 'local-fallback');

console.log('providers-bus tests: passed');
