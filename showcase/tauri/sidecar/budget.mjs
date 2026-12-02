// Monthly Euro Budget guard (`T039`): tracks cloud agent costs atomically and soft-caps background cards to Ollama.
import path from 'node:path';
import { DIR, readJson, writeJson } from './store.mjs';

const roundEur = (n) => Math.round(Math.max(0, Number(n) || 0) * 10000) / 10000;

/** Compute Euro cost for `{ inputTokens, outputTokens }` using `AgentCard.costPer1kEur`. */
export function estimateEuroCost(usage = {}, costPer1kEur = { input: 0, output: 0 }) {
  const inCost = ((Number(usage.inputTokens) || 0) / 1000) * (Number(costPer1kEur.input) || 0);
  const outCost = ((Number(usage.outputTokens) || 0) / 1000) * (Number(costPer1kEur.output) || 0);
  return roundEur(inCost + outCost);
}

/** Create persistent monthly `BudgetLedger` with Soft-Cap on Ollama and strict Live-Voice protection. */
export function createBudgetGuard({
  file = path.join(DIR, 'budget.json'), limitEur = 20, warnPct = 80,
  nowMonth = () => new Date().toISOString().slice(0, 7),
} = {}) {
  const fresh = (month) => ({ month, spentEur: 0, limitEur, warnPct, softCapActive: false, byAgent: {} });

  function getLedger() {
    const month = nowMonth();
    const cur = readJson(file, { backup: true });
    if (!cur || cur.month !== month) return fresh(month);
    return { ...fresh(month), ...cur, limitEur, warnPct, softCapActive: Number(cur.spentEur || 0) >= limitEur };
  }

  async function recordUsage(agentId, usage, costPer1kEur) {
    const ledger = getLedger();
    const deltaEur = estimateEuroCost(usage, costPer1kEur);
    ledger.spentEur = roundEur(ledger.spentEur + deltaEur);
    ledger.byAgent[agentId] = roundEur((ledger.byAgent[agentId] || 0) + deltaEur);
    ledger.softCapActive = ledger.spentEur >= ledger.limitEur;
    await writeJson(file, ledger, { backup: true });
    const pct = ledger.limitEur > 0 ? (ledger.spentEur / ledger.limitEur) * 100 : 0;
    return { deltaEur, warning: pct >= ledger.warnPct, ledger };
  }

  function decideRoute({ preferredAgent = 'claude', isLiveVoice = false, localAgent = 'ollama' } = {}) {
    const ledger = getLedger();
    if (isLiveVoice) return { agentId: preferredAgent, allowContinue: true, reason: null, ledger };
    if (ledger.softCapActive) return { agentId: localAgent, allowContinue: true, reason: 'budget_soft_cap', ledger };
    return { agentId: preferredAgent, allowContinue: true, reason: null, ledger };
  }

  return { getLedger, recordUsage, decideRoute };
}
