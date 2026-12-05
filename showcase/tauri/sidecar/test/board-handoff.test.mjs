// Kanban handoff (board-handoff.mjs): the note, reading Claude Code transcripts, finding recent sessions. Run: npm test
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  antigravityPrompt, claudeSessions, findAntigravityControls, findAntigravityWindow,
  handoffText, latestClaudeSession, parseClaudeReply, parseClaudeTail, sendPromptToAntigravity, shouldStartNewAntigravityChat,
} from '../board-handoff.mjs';
import { CONNECTOR_CATALOG } from '../connectors-catalog.mjs';
import { createTools } from '../tools.mjs';

const note = handoffText({ title: 'Kochbuch', goal: 'Landingpage bauen', state: 'stopped', note: 'Gestoppt: Jarvis wurde beendet', files: ['index.html'], dir: 'C:/x', to: 'Claude Code' });
assert.match(note, /^# Übergabe: Kochbuch/);
assert.ok(note.includes('an Claude Code') && note.includes('Landingpage bauen') && note.includes('- index.html') && note.includes('Gestoppt'), 'goal, state and files are in the note');

const lines = [
  '{"type":"user","message":{"content":"erste Frage"},"cwd":"D:\\\\Games\\\\BMH"}',
  'not json',
  '{"type":"custom-title","customTitle":"Ersatzbank überarbeiten"}',
  '{"type":"user","isSidechain":true,"message":{"content":"subagent prompt"},"cwd":"D:\\\\Games\\\\BMH"}',
  '{"type":"user","message":{"content":"mach die Bank   größer"},"cwd":"D:\\\\Games\\\\BMH"}',
  '{"type":"user","message":{"content":[{"type":"tool_result"}]}}',
].join('\n');
assert.deepEqual(parseClaudeTail(lines), { title: 'Ersatzbank überarbeiten', cwd: 'D:\\Games\\BMH', at: 0, prompt: 'mach die Bank größer' });
// Activity is the last real message's time, not bookkeeping lines the app appends to idle sessions.
const stale = new Date(Date.now() - 3 * 3600_000).toISOString();
const idle = `{"type":"user","timestamp":"${stale}","message":{"content":"alt"}}\n{"type":"cost-state","sessionId":"x"}`;
assert.equal(parseClaudeTail(idle).at, Date.parse(stale));

const T = fs.mkdtempSync(path.join(os.tmpdir(), 'jarvis-cc-'));
try {
  fs.mkdirSync(path.join(T, 'proj'));
  fs.writeFileSync(path.join(T, 'proj', 'abcdef1234.jsonl'), lines);
  const old = path.join(T, 'proj', 'old.jsonl');
  fs.writeFileSync(old, lines);
  const twoHours = (Date.now() - 2 * 3600_000) / 1000;
  fs.utimesSync(old, twoHours, twoHours);
  fs.writeFileSync(path.join(T, 'proj', 'idle.jsonl'), idle); // just touched, but its last message is 3 hours old
  const s = claudeSessions({ root: T });
  assert.equal(s.length, 1, 'only sessions with a message in the last hour');
  assert.equal(s[0].id, 'Claude abcdef12');
  assert.equal(s[0].status, 'in_progress');
  assert.equal(s[0].title, 'Ersatzbank überarbeiten');
  assert.ok(s[0].live && s[0].external && s[0].dir === 'D:\\Games\\BMH');
  assert.deepEqual(claudeSessions({ root: path.join(T, 'missing') }), [], 'no Claude Code here: no cards');

  // Claude Code assistant reply extraction + latestClaudeSession
  const ccLines = [
    '{"type":"user","cwd":"D:\\\\Proj\\\\Demo","message":{"content":"Wie ist der Stand?"}}',
    '{"type":"assistant","message":{"content":[{"type":"text","text":"Der Build ist fertig."},{"type":"text","text":"Alle Tests gruen."}]}}',
  ].join('\n');
  fs.writeFileSync(path.join(T, 'proj', 'feedface1234.jsonl'), ccLines);
  assert.match(parseClaudeReply(ccLines), /Der Build ist fertig\.\s+Alle Tests gruen\./);
  const latestCc = latestClaudeSession({ root: T, projectDir: 'Demo' });
  assert.equal(latestCc?.id, 'feedface1234');
  assert.match(latestCc?.reply || '', /Alle Tests gruen/);
} finally {
  fs.rmSync(T, { recursive: true, force: true });
}

// Shared MCP presets (ai-memory, project-todos, claude-code) + read_ide_session tool
for (const presetId of ['ai-memory', 'project-todos', 'claude-code']) {
  const c = CONNECTOR_CATALOG.find((x) => x.id === presetId);
  assert.ok(c, `CONNECTOR_CATALOG includes ${presetId}`);
  const spec = c.preset();
  assert.ok(spec.name && spec.command && Array.isArray(spec.args), `${presetId} preset has valid stdio command`);
}
{
  const noop = async () => {};
  const { tools } = createTools({ allowActions: () => false, ui: () => {}, ask: async () => false, openUrl: noop, onCommitments: noop, showList: noop, fmtWhen: String, commitmentsText: () => '', userName: 'Test' });
  const readIde = tools.find((t) => t.name === 'read_ide_session');
  assert.ok(readIde, 'read_ide_session tool registered');
  const ccRes = await readIde.execute({ target: 'claude-code', project: '__nonexistent_proj_xyz__' });
  assert.match(ccRes, /Keine aktive Claude-Code-Sitzung/);
}

// Antigravity window matching + existing chat vs new chat routing
assert.equal(antigravityPrompt({ title: 'BMH Fix' }), 'Lies JARVIS_HANDOFF.md in diesem Ordner („BMH Fix“) und mach dort weiter.');
const wins = [
  { id: 1, app: 'Antigravity', title: 'app-v2 — Antigravity' },
  { id: 2, app: 'Antigravity', title: 'app — Antigravity' },
];
assert.equal(findAntigravityWindow(wins, 'D:\\Work\\app')?.id, 2, 'prefers exact folder match over prefix');
assert.equal(findAntigravityWindow(wins, 'D:\\Work\\missing'), null, 'never hijacks another project window');
assert.equal(findAntigravityWindow(wins, 'D:\\Work\\missing', new Set([1]))?.id, 2, 'accepts newly opened window when excludeIds given');

assert.equal(findAntigravityWindow([{ id: 3, app: 'Antigravity', title: 'BMH V2 AK Edition — Antigravity' }], 'D:\\KI_Projekte\\Games\\BMH V2  AK Edition')?.id, 3, 'matches folder names when multiple spaces collapse');

assert.equal(shouldStartNewAntigravityChat({ existingWindow: true, inputCtrl: { id: 5 }, newConversation: 'auto' }), false, 'existing project chat continues');
assert.equal(shouldStartNewAntigravityChat({ existingWindow: true, inputCtrl: null, newConversation: 'auto' }), true, 'existing window without chat opens new chat');
assert.equal(shouldStartNewAntigravityChat({ existingWindow: false, inputCtrl: { id: 5 }, newConversation: 'auto' }), true, 'freshly opened window starts new chat');

// Case 1: existing project window with open chat input -> continue in existing chat (no new conversation step)
{
  const acts = [];
  const res = await sendPromptToAntigravity({
    prompt: 'Lies JARVIS_HANDOFF.md',
    projectDir: 'D:\\KI\\BMH-V2',
    launchIfMissing: async () => {},
    hands: async (cmd) => {
      if (cmd === 'windows') return { windows: [{ id: 10, app: 'Antigravity', title: 'BMH-V2 — Antigravity' }] };
      if (cmd === 'locate') return { window: { id: 10, app: 'Antigravity', title: 'BMH-V2 — Antigravity' } };
      if (cmd === 'ui') return { controls: [{ id: 4, role: 'textbox', label: 'Ask anything' }, { id: 3, role: 'button', label: 'New Conversation' }] };
      return {};
    },
    runAct: async (plan) => { acts.push(plan); return { window: { id: 10, app: 'Antigravity' }, done: plan.steps.map((s) => s.do) }; },
  });
  assert.equal(res.useNewChat, false);
  assert.deepEqual(acts[0].steps.map((s) => s.do), ['fill', 'key']);
}

// Case 2: existing window without visible chat input -> open new chat first, then fill refreshed control
{
  const acts = [];
  const res = await sendPromptToAntigravity({
    prompt: 'Lies JARVIS_HANDOFF.md',
    projectDir: 'D:\\KI\\BMH-V2',
    launchIfMissing: async () => {},
    hands: async (cmd) => {
      if (cmd === 'windows') return { windows: [{ id: 11, app: 'Antigravity', title: 'BMH-V2 — Antigravity' }] };
      if (cmd === 'locate') return { window: { id: 11, app: 'Antigravity', title: 'BMH-V2 — Antigravity' } };
      if (cmd === 'ui') return { controls: [{ id: 2, role: 'button', label: 'New Conversation' }] };
      return {};
    },
    runAct: async (plan) => {
      acts.push(plan);
      return { window: { id: 11, app: 'Antigravity' }, controls: [{ id: 9, role: 'edit', label: 'Chat Eingabe' }], done: plan.steps.map((s) => s.do) };
    },
  });
  assert.equal(res.useNewChat, true);
  assert.equal(acts.length, 2);
  assert.deepEqual(acts[0].steps.map((s) => s.do), ['click', 'wait']);
  assert.deepEqual(acts[1].steps, [{ do: 'fill', field: 'Chat Eingabe', text: 'Lies JARVIS_HANDOFF.md' }, { do: 'key', key: 'return' }]);
}

// Case 3: project window not open yet -> launches app, waits for matching window, starts new chat
{
  let opened = false, polls = 0;
  const acts = [];
  const res = await sendPromptToAntigravity({
    prompt: 'Lies JARVIS_HANDOFF.md',
    projectDir: 'D:\\KI\\NeuProjekt',
    waitMs: 500, pollMs: 10,
    launchIfMissing: async () => { opened = true; },
    hands: async (cmd) => {
      if (cmd === 'windows') {
        polls += 1;
        return { windows: opened && polls >= 3 ? [{ id: 20, app: 'Antigravity', title: 'NeuProjekt — Antigravity' }] : [{ id: 1, app: 'Antigravity', title: 'Anderes — Antigravity' }] };
      }
      if (cmd === 'ui') return { controls: [{ id: 6, role: 'textbox', label: 'Ask anything' }] };
      return {};
    },
    runAct: async (plan) => { acts.push(plan); return { window: { id: 20, app: 'Antigravity' }, done: plan.steps.map((s) => s.do) }; },
  });
  assert.equal(opened, true);
  assert.equal(res.useNewChat, true);
  assert.equal(res.window.id, 20);
  assert.deepEqual(acts[0].steps.map((s) => s.do), ['key', 'wait', 'fill', 'key']);
}

// Case 4: only unrelated project window is open and target window never opens -> fails safely without hijacking
await assert.rejects(
  sendPromptToAntigravity({
    prompt: 'Lies JARVIS_HANDOFF.md',
    projectDir: 'D:\\KI\\Unbekannt',
    waitMs: 30, pollMs: 10,
    hands: async (cmd) => (cmd === 'windows' ? { windows: [{ id: 1, app: 'Antigravity', title: 'Anderes — Antigravity' }] } : {}),
    runAct: async () => { throw new Error('must not act on wrong window'); },
  }),
  /nicht geöffnet/,
);

// Case 4b: handoff_antigravity without launchIfMissing continues directly in the active chat when inputCtrl exists
{
  const acts = [];
  const res = await sendPromptToAntigravity({
    prompt: 'Mach hier im Chat weiter',
    newConversation: 'auto',
    hands: async (cmd) => (cmd === 'locate'
      ? { window: { id: 30, app: 'Antigravity', title: 'Projekt — Antigravity' } }
      : cmd === 'ui' ? { controls: [{ id: 8, role: 'textbox', label: 'Ask anything' }] } : {}),
    runAct: async (plan) => { acts.push(plan); return { window: { id: 30, app: 'Antigravity' }, done: plan.steps.map((s) => s.do) }; },
  });
  assert.equal(res.useNewChat, false);
  assert.deepEqual(acts[0].steps.map((s) => s.do), ['fill', 'key']);
}

{
  const { projectFromAntigravityTitle, buildIdePickerChoices } = await import('../board-handoff.mjs');
  assert.equal(projectFromAntigravityTitle('Projekt Gemeni Live J.A.R.V.I.S - Antigravity'), 'Projekt Gemeni Live J.A.R.V.I.S');
  assert.equal(projectFromAntigravityTitle('Antigravity'), 'Antigravity');

  const ag = buildIdePickerChoices({
    kind: 'antigravity',
    agWindows: [
      { id: 101, app: 'Antigravity', title: 'K_Node++ — Antigravity' },
      { id: 102, app: 'Notepad', title: 'notes.txt' },
    ],
    connected: true,
  });
  assert.equal(ag.choices.includes('K_Node++ · Aktueller Chat'), true);
  assert.equal(ag.choices.includes('K_Node++ · Neuer Chat'), true);
  assert.equal(ag.choices.includes('Verbindung trennen'), true);
  assert.equal(ag.choices.includes('Abbrechen'), true);
  assert.deepEqual(ag.map.get('K_Node++ · Aktueller Chat'), {
    kind: 'antigravity', winId: 101, project: 'K_Node++', title: 'K_Node++ — Antigravity', newChat: false, label: 'K_Node++',
  });
  assert.equal(ag.map.get('K_Node++ · Neuer Chat')?.newChat, true);

  const cc = buildIdePickerChoices({
    kind: 'claude-code',
    claudeList: [{ id: 'sess-1', title: 'Fix HUD', dir: 'D:/repos/jarvis' }],
    connected: false,
  });
  assert.equal(cc.choices.includes('Fix HUD (jarvis)'), true);
  assert.equal(cc.choices.includes('Verbindung trennen'), false);
  assert.deepEqual(cc.map.get('Fix HUD (jarvis)'), {
    kind: 'claude-code', id: 'sess-1', title: 'Fix HUD', dir: 'D:/repos/jarvis', label: 'Fix HUD',
  });

  const { isAntigravityWindow, sendPromptToAntigravity } = await import('../board-handoff.mjs');
  const { createTools } = await import('../tools.mjs');
  assert.equal(isAntigravityWindow({ app: 'Explorer', title: 'Antigravity-Notizen' }), false);
  assert.equal(isAntigravityWindow({ app: 'Antigravity', title: 'K_Node++' }), true);

  const longTitle = 'SehrLangerProjektOrdnerNameFuerTestZweckeMehrAlsVierzigZeichen — Antigravity';
  const dupAg = buildIdePickerChoices({
    kind: 'antigravity',
    agWindows: [
      { id: 201, app: 'Antigravity', title: longTitle },
      { id: 202, app: 'Antigravity', title: longTitle },
    ],
  });
  assert.equal(dupAg.map.size, 4);
  const firstVal = [...dupAg.map.values()][0];
  assert.ok(firstVal.project.length > 40);
  assert.ok(firstVal.label.length <= 22);

  let askedOpts = null;
  const mockTools = createTools({
    hands: async (cmd) => {
      if (cmd === 'windows') return { windows: [{ id: 501, app: 'Antigravity', title: 'Demo — Antigravity' }] };
      if (cmd === 'ui') return { controls: [], texts: [], elsewhere: ['Hallo', 'Antwort bereit'] };
      return null;
    },
    runAct: async () => ({ done: ['ok'] }),
    ask: async (opts) => { askedOpts = opts; return 'Antigravity'; },
    openUrl: () => {},
    userName: 'Tester',
    activeIde: () => ({ kind: 'antigravity', winId: 501, project: 'Demo', title: 'Demo — Antigravity', newChat: false }),
    workdir: process.cwd(),
  });
  const readRes = await mockTools.tools.find((t) => t.name === 'read_ide_session').execute({ target: 'auto' });
  assert.ok(readRes.includes('Antwort bereit'));

  const chooseRes = await mockTools.tools.find((t) => t.name === 'choose_agent').execute({ task: 'Test', recommended: 'antigravity' });
  assert.equal(askedOpts?.returnChoice, true);
  assert.ok(chooseRes.includes('Selected agent: antigravity'));

  const noHandsTools = createTools({
    hands: null,
    ask: async () => 'no',
    openUrl: () => {},
    userName: 'Tester',
    workdir: process.cwd(),
  });
  const noHandsRead = await noHandsTools.tools.find((t) => t.name === 'read_ide_session').execute({ target: 'antigravity' });
  assert.ok(noHandsRead.includes('Desktop-Steuerung'));
}

// Case 5: minimized Antigravity window wakes via locate BEFORE launchIfMissing and reuses existing chat without spawning another instance
{
  let launched = false, restored = false;
  const acts = [];
  const res = await sendPromptToAntigravity({
    prompt: 'Lies JARVIS_HANDOFF.md',
    projectDir: 'D:\\KI\\K_Tresor',
    launchIfMissing: async () => { launched = true; },
    hands: async (cmd) => {
      if (cmd === 'windows') return { windows: restored ? [{ id: 44, app: 'Antigravity', title: 'K_Tresor — Antigravity' }] : [] };
      if (cmd === 'locate') { restored = true; return { window: { id: 44, app: 'Antigravity', title: 'K_Tresor — Antigravity' } }; }
      if (cmd === 'ui') return { controls: [{ id: 7, role: 'textbox', label: 'Ask anything' }] };
      return {};
    },
    runAct: async (plan) => { acts.push(plan); return { window: { id: 44, app: 'Antigravity' }, done: plan.steps.map((s) => s.do) }; },
  });
  assert.equal(launched, false, 'must not spawn another instance when minimized window matches');
  assert.equal(res.useNewChat, false);
  assert.equal(res.window.id, 44);
}

console.log('board handoff tests: passed');
