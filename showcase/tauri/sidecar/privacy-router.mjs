// Text privacy switch (`T037`): detects PII, API keys & financial data and steers them to `localOnly` agents.
export const DEFAULT_TEXT_PATTERNS = [
  ['api_key', /\b(?:sk-[a-zA-Z0-9_-]{12,}|AIza[0-9A-Za-z_-]{20,}|gh[pousr]_[A-Za-z0-9]{16,}|AKIA[0-9A-Z]{16})\b/],
  ['iban', /\b[A-Z]{2}\d{2}(?:\s?\d{4}){3,5}\b/],
  ['password', /\b(?:passwor[dt]|kennwort|geheimzahl)\s*[:=]\s*\S+/i],
  ['finance_tax', /\b(?:steuerbescheid|steuererkl[aä]rung|gehaltsabrechnung|lohnabrechnung|kontoauszug|pin\s*[:=]|tan\s*[:=])\b/i],
  ['email_pii', /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/i],
];

/** Classify text against default and custom `PrivacyPolicy.textPatterns`. */
export function classifyPrivacyText(text, policy = {}) {
  const s = String(text ?? '');
  const matches = [];
  for (const [label, re] of DEFAULT_TEXT_PATTERNS) if (re.test(s)) matches.push(label);
  for (const pat of policy?.textPatterns ?? []) {
    try { if (new RegExp(pat, 'i').test(s)) matches.push(`custom:${pat}`); } catch {}
  }
  return { sensitive: matches.length > 0, matches };
}

/** Route sensitive text strictly to the first registered `localOnly` agent (Ollama), else keep `preferredAgent`. */
export function routeByPrivacy(text, { agents = [], preferredAgent = 'claude', policy } = {}) {
  const check = classifyPrivacyText(text, policy);
  if (!check.sensitive) return { agentId: preferredAgent, localOnly: false, reason: null, matches: [] };
  const local = agents.find((a) => a?.localOnly === true) ?? { id: 'ollama', localOnly: true };
  return { agentId: local.id, localOnly: true, reason: 'privacy_local_only', matches: check.matches };
}
