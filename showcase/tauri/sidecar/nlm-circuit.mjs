// NotebookLM session bridge wrapper & non-blocking Circuit Breaker (`contracts/connector-circuit-contract.md`, `T031`).
import { readContextNotes, saveResearchBundle } from './secondbrain.mjs';

const AUTH_FAIL = /\b40[13]\b|cookie|session|unauthori[sz]ed|login|selector/i;

/** Create decoupled NotebookLM circuit breaker with <5s failover to Second Brain `_context` & web search. */
export function createNlmCircuit({
  timeoutMs = 15_000, cooldownMs = 60_000, maxFailures = 2,
  contextDir = '', researchDir = '', webFallback = async () => [], onNodeChange,
} = {}) {
  let enabled = true, circuitState = 'closed', health = 'green', failures = 0, lastLatencyMs = 0, openedAt = 0;
  let statusMessage = 'Circuit Closed · Session OK';

  function toConnectorNode() {
    return {
      id: 'notebooklm', kind: 'connector', label: 'NotebookLM', enabled,
      health: enabled ? health : 'gray', circuitState, statusMessage,
      metrics: { latencyMs: lastLatencyMs, failures, spentEur: 0 },
      quickActions: [{ id: 'renew_session', label: 'Session erneuern' }, { id: 'enable_fallback', label: 'Fallback aktivieren' }],
    };
  }
  const emitNode = () => onNodeChange?.(toConnectorNode());

  async function fallbackResult(topic, reason) {
    const contextNotes = readContextNotes(contextDir, topic);
    const webResults = await Promise.resolve(webFallback(topic)).catch(() => []);
    return { ok: false, fallback: 'secondbrain_web', reason, contextNotes, webResults, node: toConnectorNode() };
  }

  function trip(err) {
    failures += 1;
    const msg = String(err?.message ?? err ?? 'NotebookLM failure');
    const authErr = AUTH_FAIL.test(msg) || err?.status === 401 || err?.status === 403;
    if (authErr || failures >= maxFailures) {
      circuitState = 'open';
      health = authErr ? 'red' : 'yellow';
      openedAt = Date.now();
      statusMessage = authErr ? 'Session erneuern (Cookie/Auth)' : `Fallback aktiv: ${msg.slice(0, 60)}`;
    } else {
      health = 'yellow';
      statusMessage = msg.slice(0, 80);
    }
    emitNode();
    return msg;
  }

  async function withTimeout(fn) {
    let timer;
    try {
      return await Promise.race([
        Promise.resolve().then(fn),
        new Promise((_, reject) => { timer = setTimeout(() => reject(new Error(`Timeout after ${timeoutMs}ms`)), timeoutMs); timer.unref?.(); }),
      ]);
    } finally { clearTimeout(timer); }
  }

  async function run({ topic = 'research', date, invoke } = {}) {
    if (!enabled) return fallbackResult(topic, 'disabled');
    if (circuitState === 'open' && Date.now() - openedAt < cooldownMs) return fallbackResult(topic, statusMessage);
    if (circuitState === 'open') circuitState = 'half_open';
    const t0 = Date.now();
    try {
      const out = await withTimeout(invoke);
      lastLatencyMs = Date.now() - t0;
      failures = 0; circuitState = 'closed'; health = 'green'; statusMessage = 'Circuit Closed · Session OK';
      const saved = researchDir ? saveResearchBundle({ researchRoot: researchDir, date, topic, ...out }) : null;
      emitNode();
      return { ok: true, saved, latencyMs: lastLatencyMs, node: toConnectorNode() };
    } catch (err) {
      lastLatencyMs = Date.now() - t0;
      return fallbackResult(topic, trip(err));
    }
  }

  async function renewSession(probeFn) {
    circuitState = 'half_open'; health = 'yellow'; statusMessage = 'Prüfe Session…'; emitNode();
    try {
      await withTimeout(probeFn);
      failures = 0; circuitState = 'closed'; health = 'green'; statusMessage = 'Circuit Closed · Session OK';
      emitNode();
      return { ok: true, node: toConnectorNode() };
    } catch (err) {
      return { ok: false, error: trip(err), node: toConnectorNode() };
    }
  }

  return { run, renewSession, toConnectorNode, setEnabled(v) { enabled = Boolean(v); emitNode(); return toConnectorNode(); } };
}
