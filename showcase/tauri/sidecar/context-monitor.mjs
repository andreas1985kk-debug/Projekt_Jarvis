// 3-signal context & limit monitor: API token usage, heuristic approxTokens, and limits.mjs cooldowns.
import { createLimits, limitFrom } from './limits.mjs';
import { approxTokens } from './store.mjs';

const clampPct = (v) => Math.max(0, Math.min(100, Math.round(v * 10) / 10));

/** Create a per-agent 3-signal monitor driving proactive >=80% handoffs and 429 fallback. */
export function createContextMonitor({ budgetTokens = 100_000, warnAtPct = 80, limits = createLimits() } = {}) {
  const agents = new Map();
  const stateOf = (id) => {
    let s = agents.get(id);
    if (!s) { s = { apiPct: null, heuristicPct: 0, limitKind: null }; agents.set(id, s); }
    return s;
  };

  function recordApiUsage(agentId, { usedTokens = 0, maxTokens = budgetTokens } = {}) {
    const cap = maxTokens > 0 ? maxTokens : budgetTokens;
    stateOf(agentId).apiPct = clampPct((Number(usedTokens) / cap) * 100);
  }

  function recordMessages(agentId, messages = []) {
    const tokens = approxTokens(Array.isArray(messages) ? messages : []);
    stateOf(agentId).heuristicPct = clampPct((tokens / budgetTokens) * 100);
  }

  function recordError(agentId, err) {
    const hit = limitFrom(err);
    if (!hit) return null;
    stateOf(agentId).limitKind = hit.kind;
    limits.mark(agentId, hit.until, hit.kind);
    return hit;
  }

  function evaluate(agentId) {
    const s = stateOf(agentId);
    const limitActive = limits.isLimited(agentId);
    const effectivePct = clampPct(Math.max(s.apiPct ?? 0, s.heuristicPct));
    if (limitActive) {
      return { apiPct: s.apiPct, heuristicPct: s.heuristicPct, effectivePct, limitActive: true, health: 'red', shouldHandoff: true, reason: 'rate_limit' };
    }
    if (effectivePct >= warnAtPct) {
      return {
        apiPct: s.apiPct, heuristicPct: s.heuristicPct, effectivePct, limitActive: false,
        health: effectivePct >= 95 ? 'red' : 'yellow', shouldHandoff: true, reason: 'context_80pct',
      };
    }
    return { apiPct: s.apiPct, heuristicPct: s.heuristicPct, effectivePct, limitActive: false, health: 'green', shouldHandoff: false, reason: null };
  }

  function toAgentSignals(agentId) {
    const { apiPct, heuristicPct, limitActive } = evaluate(agentId);
    return { apiPct, heuristicPct, limitActive };
  }

  return { recordApiUsage, recordMessages, recordError, evaluate, toAgentSignals, limits };
}
