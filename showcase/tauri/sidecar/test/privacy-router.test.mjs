// Unit tests for PII/Key/Financial Privacy Router (`T034`, `T037`).
import assert from 'node:assert/strict';
import { classifyPrivacyText, routeByPrivacy } from '../privacy-router.mjs';

const agents = [
  { id: 'claude', localOnly: false },
  { id: 'codex', localOnly: false },
  { id: 'ollama', localOnly: true },
];

// Ordinary prompt -> keeps cloud chain
const normal = classifyPrivacyText('Refactor kanban.mjs transitions to add unit coverage.');
assert.equal(normal.sensitive, false);
assert.deepEqual(normal.matches, []);
assert.equal(routeByPrivacy('Refactor kanban.mjs', { agents, preferredAgent: 'claude' }).agentId, 'claude');

// API Keys (OpenAI/Anthropic/Google/GitHub/AWS), IBAN, E-Mail & financial terms -> localOnly ollama
const cases = [
  ['API key', 'Use key sk-proj-abc1234567890XYZ987654 to test'],
  ['Google key', 'GEMINI_API_KEY=AIzaSyDummySecretKeyValue1234567890'],
  ['GitHub PAT', 'token ghp_1234567890abcdef1234567890abcdef1234'],
  ['IBAN', 'Transfer to DE89 3704 0044 0532 0130 00 please'],
  ['Password', 'My db password: SuperSecret!99'],
  ['Tax/Finance', 'Bitte Steuerbescheid und Gehaltsabrechnung 2025 prüfen'],
];

for (const [label, text] of cases) {
  const c = classifyPrivacyText(text);
  assert.equal(c.sensitive, true, `${label} must be flagged sensitive`);
  assert.ok(c.matches.length > 0);
  const routed = routeByPrivacy(text, { agents, preferredAgent: 'claude' });
  assert.equal(routed.agentId, 'ollama', `${label} must route locally`);
  assert.equal(routed.localOnly, true);
}

// Custom user pattern in PrivacyPolicy
const custom = classifyPrivacyText('Patient AKTE-9910', { textPatterns: ['AKTE-[0-9]+'] });
assert.equal(custom.sensitive, true);

console.log('privacy-router tests: passed');
