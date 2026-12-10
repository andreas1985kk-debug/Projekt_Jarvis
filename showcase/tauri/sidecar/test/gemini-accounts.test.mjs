// Several Google accounts: adding, daily counters, limits and the free one to switch to. Run: node test/gemini-accounts.test.mjs
import assert from 'node:assert/strict';
import { MAX_ACCOUNTS, accountsView, addAccount, countUsage, freeAccount, isQuotaError, markLimited, quotaReset } from '../gemini-accounts.mjs';

const T = Date.parse('2026-12-04T10:00:00Z');
let { list, id: a } = addAccount([], 'Privat', T);
({ list } = addAccount(list, '', T + 1));
const b = list[1].id;
assert.equal(list[1].label, 'Konto 2', 'a name when none is given');
list = countUsage(list, a, 1200, T);
list = countUsage(list, a, 800, T);
assert.deepEqual(accountsView(list, a, T).map((x) => [x.label, x.active, x.requests, x.tokens]), [['Privat', true, 2, 2000], ['Konto 2', false, 0, 0]]);
assert.equal(freeAccount(list, a, T).id, b, 'the other account is free');
list = markLimited(list, a, T + 3600_000, T);
assert.equal(accountsView(list, a, T)[0].limitedUntil, T + 3600_000);
assert.equal(accountsView(list, a, T + 2 * 3600_000)[0].limitedUntil, 0, 'free again after the limit');
list = markLimited(list, b, 0, T);
assert.equal(freeAccount(list, a, T), null, 'none free when both are at their limit');
assert.equal(accountsView(list, a, T + 864e5)[0].requests, 0, 'counters start over each day');
let many = [];
for (let i = 0; i < MAX_ACCOUNTS; i++) many = addAccount(many, `k${i}`, T + i).list;
assert.throws(() => addAccount(many, 'one more', T), /At most/);
assert.equal(countUsage(list, b, 5000, T, 10).find((x) => x.id === b).requests, 10, 'an agent run counts all its turns');
assert.equal(quotaReset(Date.parse('2026-12-04T07:00:00Z')), Date.parse('2026-12-04T08:00:00Z'));
assert.equal(quotaReset(Date.parse('2026-12-04T13:00:00Z')), Date.parse('2026-12-05T08:00:00Z'), 'after the reset: the next day');
assert.ok(isQuotaError('agent_end {"reason":"Gemini API error (429): You exceeded your current quota"}'));
assert.ok(!isQuotaError('speech_error rate limiting for a minute'));
console.log('gemini accounts tests: passed');
