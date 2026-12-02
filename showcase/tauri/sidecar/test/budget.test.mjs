// Unit tests for Euro monthly BudgetLedger, reset, and Live-Voice protection (`T036`, `T039`).
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createBudgetGuard, estimateEuroCost } from '../budget.mjs';

const cost = estimateEuroCost({ inputTokens: 1000, outputTokens: 2000 }, { input: 0.003, output: 0.015 });
assert.equal(cost, 0.033);

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'jarvis-budget-'));
const file = path.join(tmp, 'budget.json');
let currentMonth = '2026-12';

try {
  const guard = createBudgetGuard({ file, limitEur: 1.0, warnPct: 80, nowMonth: () => currentMonth });
  assert.equal(guard.getLedger().spentEur, 0);
  assert.equal(guard.getLedger().softCapActive, false);

  // Spend 0.85 EUR -> triggers warnPct (85%) but not softCap yet
  const s1 = await guard.recordUsage('claude', { inputTokens: 100000, outputTokens: 36667 }, { input: 0.003, output: 0.015 });
  assert.equal(s1.warning, true);
  assert.equal(s1.ledger.softCapActive, false);

  // Cross 1.00 EUR limit -> softCapActive becomes true
  const s2 = await guard.recordUsage('claude', { inputTokens: 50000, outputTokens: 20000 }, { input: 0.003, output: 0.015 });
  assert.equal(s2.ledger.softCapActive, true);
  assert.ok(s2.ledger.byAgent.claude >= 1.0);

  // Background Kanban task is steered to local ollama; Live-Voice stream is NEVER aborted
  const bgDecision = guard.decideRoute({ preferredAgent: 'claude', isLiveVoice: false });
  assert.equal(bgDecision.agentId, 'ollama');
  assert.equal(bgDecision.reason, 'budget_soft_cap');

  const voiceDecision = guard.decideRoute({ preferredAgent: 'gemini', isLiveVoice: true });
  assert.equal(voiceDecision.agentId, 'gemini');
  assert.equal(voiceDecision.allowContinue, true);

  // Persistence survives reload
  const reloaded = createBudgetGuard({ file, limitEur: 1.0, nowMonth: () => currentMonth });
  assert.equal(reloaded.getLedger().softCapActive, true);

  // Monthly rollover resets spentEur and clears softCapActive
  currentMonth = '2027-01';
  const reset = reloaded.getLedger();
  assert.equal(reset.month, '2027-01');
  assert.equal(reset.spentEur, 0);
  assert.equal(reset.softCapActive, false);
} finally {
  fs.rmSync(tmp, { recursive: true, force: true });
}

console.log('budget tests: passed');
