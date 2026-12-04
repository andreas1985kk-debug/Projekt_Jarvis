// Several Google (Gemini API) accounts: one key each, one active at a time, switched by hand on the Model page.
// Gemini can't be asked how much is left, so each account counts what Jarvis used on it today and remembers until
// when it hit its limit. Keys live in the secrets store (secretOf); config keeps only labels and counters.
export const MAX_ACCOUNTS = 5;
export const secretOf = (id) => `gemini-account-${id}`;
const today = (now) => new Date(now).toDateString();

/** The accounts as stored (config.geminiAccounts), cleaned up: at most MAX_ACCOUNTS, counters reset on a new day. */
export function accountsOf(list, now = Date.now()) {
  const day = today(now);
  return (Array.isArray(list) ? list : []).filter((a) => a && typeof a.id === 'string').slice(0, MAX_ACCOUNTS)
    .map((a) => (a.day === day ? { ...a } : { ...a, day, requests: 0, tokens: 0 }));
}

export function addAccount(list, label, now = Date.now()) {
  const all = accountsOf(list, now);
  if (all.length >= MAX_ACCOUNTS) throw new Error(`At most ${MAX_ACCOUNTS} Google accounts.`);
  const id = `g${now.toString(36)}`;
  const name = String(label ?? '').trim().slice(0, 40) || `Konto ${all.length + 1}`;
  return { list: [...all, { id, label: name, day: today(now), requests: 0, tokens: 0, limitedUntil: 0 }], id };
}

/** One request's tokens, counted on the active account. */
export function countUsage(list, activeId, tokens, now = Date.now(), requests = 1) {
  return accountsOf(list, now).map((a) => (a.id === activeId ? { ...a, requests: a.requests + Math.max(0, requests | 0), tokens: a.tokens + Math.max(0, tokens | 0) } : a));
}

export function markLimited(list, activeId, until, now = Date.now()) {
  return accountsOf(list, now).map((a) => (a.id === activeId ? { ...a, limitedUntil: Math.max(until || 0, now + 60_000) } : a));
}

/** For the panel and the chat: each account with whether it's free right now. */
export function accountsView(list, activeId, now = Date.now()) {
  return accountsOf(list, now).map((a) => ({ id: a.id, label: a.label, active: a.id === activeId, requests: a.requests, tokens: a.tokens, limitedUntil: a.limitedUntil > now ? a.limitedUntil : 0 }));
}

/** The first other account that isn't at its limit, or null. */
export const freeAccount = (list, activeId, now = Date.now()) => accountsView(list, activeId, now).find((a) => !a.active && !a.limitedUntil) ?? null;

// Gemini's daily quota starts over at midnight Pacific time.
// shortcut: midnight PST (08:00 UTC) all year, so in summer (PDT) it's freed an hour late; use a time zone library if that matters.
export function quotaReset(now = Date.now()) {
  const d = new Date(now), at = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), 8);
  return at > now ? at : at + 864e5;
}
/** Is this log line Google saying the key's quota is used up (a 429 from the chat, an agent, Live or the voice)? */
export const isQuotaError = (text) => /exceeded your current quota|RESOURCE_EXHAUSTED/i.test(String(text));
