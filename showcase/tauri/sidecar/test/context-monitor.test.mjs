// Context monitor: 3-signal context health & handoff trigger (context-monitor.mjs). Run: npm test
import assert from 'node:assert/strict';
import { createContextMonitor } from '../context-monitor.mjs';
import { createLimits } from '../limits.mjs';

// 1) Healthy agent (<50%) -> green, no handoff
{
  const monitor = createContextMonitor({ budgetTokens: 1000, warnAtPct: 80 });
  monitor.recordApiUsage('a1', { usedTokens: 250, maxTokens: 1000 });
  monitor.recordMessages('a1', [{ role: 'user', content: 'hello world' }]);

  const ev = monitor.evaluate('a1');
  assert.equal(ev.apiPct, 25);
  assert.ok(ev.heuristicPct < 50);
  assert.ok(ev.effectivePct < 50);
  assert.equal(ev.limitActive, false);
  assert.equal(ev.health, 'green');
  assert.equal(ev.shouldHandoff, false);
  assert.equal(ev.reason, null);
  assert.deepEqual(monitor.toAgentSignals('a1'), {
    apiPct: ev.apiPct,
    heuristicPct: ev.heuristicPct,
    limitActive: false,
  });
}

// 2a) >=80% via API usage -> yellow/red, handoff with reason 'context_80pct'
{
  const monitor = createContextMonitor({ budgetTokens: 100000, warnAtPct: 80 });
  monitor.recordApiUsage('a-api', { usedTokens: 82000, maxTokens: 100000 });

  const ev = monitor.evaluate('a-api');
  assert.ok(ev.apiPct >= 80);
  assert.ok(ev.effectivePct >= 80);
  assert.ok(['yellow', 'red'].includes(ev.health));
  assert.equal(ev.shouldHandoff, true);
  assert.equal(ev.reason, 'context_80pct');
}

// 2b) >=80% via message heuristic (approxTokens) -> yellow/red, handoff with reason 'context_80pct'
{
  const monitor = createContextMonitor({ budgetTokens: 1000, warnAtPct: 80 });
  // ~3.6 chars/token in store.mjs approxTokens -> 3060 chars ~= 850 tokens (85%)
  monitor.recordMessages('a-heur', [{ role: 'user', content: 'x'.repeat(3060) }]);

  const ev = monitor.evaluate('a-heur');
  assert.ok(ev.heuristicPct >= 80);
  assert.ok(ev.effectivePct >= 80);
  assert.ok(['yellow', 'red'].includes(ev.health));
  assert.equal(ev.shouldHandoff, true);
  assert.equal(ev.reason, 'context_80pct');
}

// 3) 429 / quota error -> limitActive true, red/yellow, handoff with reason 'rate_limit'
{
  const limits = createLimits();
  const monitor = createContextMonitor({ budgetTokens: 100000, warnAtPct: 80, limits });
  monitor.recordApiUsage('a-429', { usedTokens: 10000, maxTokens: 100000 });
  monitor.recordError('a-429', Object.assign(new Error('429 Too many requests'), { status: 429 }));

  const ev = monitor.evaluate('a-429');
  assert.equal(ev.limitActive, true);
  assert.ok(['yellow', 'red'].includes(ev.health));
  assert.equal(ev.shouldHandoff, true);
  assert.equal(ev.reason, 'rate_limit');

  // 4) toAgentSignals matches { apiPct, heuristicPct, limitActive }
  assert.deepEqual(monitor.toAgentSignals('a-429'), {
    apiPct: ev.apiPct,
    heuristicPct: ev.heuristicPct,
    limitActive: true,
  });

  // Non-limit error does not activate limit
  monitor.recordError('a-other', new Error('unexpected parse failure'));
  assert.equal(monitor.evaluate('a-other').limitActive, false);
}

console.log('context-monitor tests: passed');
