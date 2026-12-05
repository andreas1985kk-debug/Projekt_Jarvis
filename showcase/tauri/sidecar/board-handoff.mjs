// Kanban "Übergeben an…": hand a card's work to another AI tool. Jarvis writes JARVIS_HANDOFF.md into the card's
// folder and starts the tool there (CLIs in a new terminal, editors with the folder open). Also: the running Claude
// Code sessions of the last hour as read-only cards. Pure helpers first (test/board-handoff.test.mjs).
import { execFile, spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

export const HANDOFF_FILE = 'JARVIS_HANDOFF.md';
const PROMPT = `Lies ${HANDOFF_FILE} in diesem Ordner und mach dort weiter.`;
const LA = process.env.LOCALAPPDATA || path.join(os.homedir(), 'AppData', 'Local');
// kind 'cli': runs in a new terminal with PROMPT; 'app': opens the folder. exe: where it usually lives on Windows.
export const TOOLS = [
  { id: 'claude-code', label: 'Claude Code', kind: 'cli', bin: 'claude', args: [PROMPT] },
  { id: 'codex', label: 'Codex', kind: 'cli', bin: 'codex', args: [PROMPT] },
  { id: 'opencode', label: 'OpenCode', kind: 'cli', bin: 'opencode', args: [] },
  { id: 'antigravity', label: 'Antigravity', kind: 'app', exe: path.join(LA, 'Programs', 'antigravity', 'Antigravity.exe') },
  { id: 'vscode', label: 'VS Code', kind: 'app', bin: 'code', exe: path.join(LA, 'Programs', 'Microsoft VS Code', 'Code.exe') },
];

/** The handoff note: what it was about, where it stands, what to do next. */
export function handoffText({ title, goal, state, note, files = [], dir, from = 'Jarvis', to, now = new Date() }) {
  const list = files.length ? files.slice(0, 30).map((f) => `- ${f}`).join('\n') : '- (keine notiert)';
  return `# Übergabe: ${title}\n\nVon ${from} an ${to} · ${now.toLocaleString('de-DE')}\nOrdner: ${dir}\n\n`
    + `## Auftrag\n${String(goal || title).trim()}\n\n## Stand\n${state}${note ? ` – ${note}` : ''}\n\n## Dateien\n${list}\n\n`
    + `## Nächster Schritt\nPrüfe den Stand in diesem Ordner, mach den Auftrag fertig und sag kurz, was du geändert hast.\n`;
}

/** Title, folder and last prompt from the end of a Claude Code transcript (JSON lines). */
export function parseClaudeTail(text) {
  let title = '', cwd = '', prompt = '', at = 0;
  for (const line of String(text).split('\n')) {
    if (!line.startsWith('{')) continue;
    let j; try { j = JSON.parse(line); } catch { continue; }
    // The app also appends bookkeeping lines (cost-state, mode) to idle sessions: only real messages count as activity.
    if ((j.type === 'user' || j.type === 'assistant') && j.timestamp) at = Math.max(at, Date.parse(j.timestamp) || 0);
    if (j.type === 'custom-title' && j.customTitle) title = j.customTitle;
    else if (j.type === 'ai-title' && j.aiTitle && !title) title = j.aiTitle;
    if (j.cwd) cwd = j.cwd;
    if (j.type === 'user' && typeof j.message?.content === 'string' && !j.isSidechain) prompt = j.message.content;
  }
  return { title, cwd, at, prompt: prompt.replace(/\s+/g, ' ').trim().slice(0, 300) };
}

/** Extract the latest assistant text reply from a Claude Code JSONL transcript tail. */
export function parseClaudeReply(text) {
  let reply = '';
  for (const line of String(text).split('\n')) {
    if (!line.startsWith('{')) continue;
    let j; try { j = JSON.parse(line); } catch { continue; }
    if (j.type !== 'assistant' || j.isSidechain) continue;
    const c = j.message?.content;
    const txt = typeof c === 'string' ? c : Array.isArray(c)
      ? c.filter((p) => p?.type === 'text' && p.text).map((p) => p.text).join('\n') : '';
    if (txt.trim()) reply = txt.replace(/\s+/g, ' ').trim().slice(0, 1500);
  }
  return reply;
}

/** Latest active Claude Code session (with its last prompt & assistant reply) for voice readback. */
export function latestClaudeSession({ root = path.join(os.homedir(), '.claude', 'projects'), projectDir = '', sessionId = '', maxAgeMs = 24 * 3600_000 } = {}) {
  const now = Date.now(), found = [];
  let dirs = [];
  try { dirs = fs.readdirSync(root, { withFileTypes: true }).filter((d) => d.isDirectory()); } catch { return null; }
  for (const d of dirs) {
    let files = [];
    try { files = fs.readdirSync(path.join(root, d.name)).filter((f) => f.endsWith('.jsonl')); } catch { continue; }
    for (const f of files) {
      const p = path.join(root, d.name, f);
      try { const at = fs.statSync(p).mtimeMs; if (now - at < maxAgeMs) found.push({ p, at, sid: f.slice(0, -6) }); } catch {}
    }
  }
  const want = String(projectDir || '').trim().toLowerCase();
  const wantId = String(sessionId || '').trim();
  const parsed = found.sort((a, b) => b.at - a.at).slice(0, 12).map(({ p, at, sid }) => {
    try {
      const size = fs.statSync(p).size, fd = fs.openSync(p, 'r'), len = Math.min(size, 256 * 1024), buf = Buffer.alloc(len);
      try { fs.readSync(fd, buf, 0, len, size - len); } finally { fs.closeSync(fd); }
      const raw = buf.toString('utf8');
      const tail = parseClaudeTail(raw), reply = parseClaudeReply(raw);
      return { id: sid, title: tail.title || path.basename(tail.cwd || '') || 'Claude-Code-Sitzung', cwd: tail.cwd, prompt: tail.prompt, reply, at: tail.at || at };
    } catch { return null; }
  }).filter(Boolean).sort((a, b) => (b.at || 0) - (a.at || 0));
  if (wantId) {
    const exact = parsed.find((s) => s.id === wantId);
    if (exact) return exact;
  }
  return (want ? parsed.find((s) => String(s.cwd || '').toLowerCase().includes(want)) : parsed[0]) ?? null;
}

/** Claude Code sessions written to in the last hour, newest first, as board cards. */
export function claudeSessions({ root = path.join(os.homedir(), '.claude', 'projects'), now = Date.now(), maxAgeMs = 3600_000, limit = 6 } = {}) {
  const found = [];
  let dirs = [];
  try { dirs = fs.readdirSync(root, { withFileTypes: true }).filter((d) => d.isDirectory()); } catch { return []; }
  for (const d of dirs) {
    let files = [];
    try { files = fs.readdirSync(path.join(root, d.name)).filter((f) => f.endsWith('.jsonl')); } catch { continue; }
    for (const f of files) {
      const p = path.join(root, d.name, f);
      try { const at = fs.statSync(p).mtimeMs; if (now - at < maxAgeMs) found.push({ p, at, sid: f.slice(0, -6) }); } catch {}
    }
  }
  return found.map(({ p, at: touched, sid }) => {
    try {
      const size = fs.statSync(p).size, fd = fs.openSync(p, 'r'), len = Math.min(size, 256 * 1024), buf = Buffer.alloc(len);
      try { fs.readSync(fd, buf, 0, len, size - len); } finally { fs.closeSync(fd); }
      const t = parseClaudeTail(buf.toString('utf8'));
      return { p, sid, t, at: t.at || touched };
    } catch { return null; }
  }).filter(Boolean).filter(({ at }) => now - at < maxAgeMs).sort((a, b) => b.at - a.at).slice(0, limit).map(({ at, sid, t }) => {
    return {
      id: `Claude ${sid.slice(0, 8)}`, title: (t.title || path.basename(t.cwd || '') || 'Claude-Code-Sitzung').slice(0, 120),
      status: now - at < 10 * 60_000 ? 'in_progress' : 'review', activeAgent: 'Claude Code', live: true, external: true,
      note: `${path.basename(t.cwd || '')}${t.prompt ? ` · „${t.prompt.slice(0, 90)}“` : ''}`, dir: t.cwd, goal: t.prompt,
    };
  });
}

const which = (bin) => new Promise((ok) => execFile(process.platform === 'win32' ? 'where.exe' : 'which', [bin], { windowsHide: true }, (e, out) => ok(e ? null : String(out).split(/\r?\n/)[0].trim() || null)));

/** The tools installed here (checked once), plus Jarvis itself for its own agents. */
export async function detectTools() {
  // shortcut: Windows only (terminal and app start below), other platforms offer no tools yet; add `open -a` / x-terminal-emulator there.
  if (process.platform !== 'win32') return [];
  const out = [];
  for (const t of TOOLS) {
    const exe = t.exe && fs.existsSync(t.exe) ? t.exe : t.bin ? await which(t.bin) : null;
    if (exe) out.push({ ...t, path: exe });
  }
  return out;
}

/** Write only `JARVIS_HANDOFF.md` into `dir` without spawning the tool process. */
export function writeHandoffFile(dir, note) {
  fs.writeFileSync(path.join(dir, HANDOFF_FILE), note, 'utf8');
}

/** Write the note and start the tool in the folder (a CLI in a new terminal window, an app with the folder). */
export function launchTool(tool, dir, note) {
  writeHandoffFile(dir, note);
  const opts = { cwd: dir, detached: true, stdio: 'ignore', windowsHide: false };
  const child = tool.kind === 'cli'
    // cmd /k ""exe" "arg"": the outer quotes keep cmd from stripping the inner ones (paths with spaces).
    ? spawn('cmd.exe', ['/c', 'start', `"${tool.label}"`, 'cmd', '/k', `""${tool.path}"${tool.args.map((x) => ` "${x}"`).join('')}"`], { ...opts, windowsVerbatimArguments: true })
    : spawn(tool.path, [dir], opts);
  child.on('error', () => {});
  child.unref();
}

export function antigravityPrompt({ title = '' } = {}) {
  const clean = String(title ?? '').replace(/\s+/g, ' ').trim();
  return clean ? `Lies ${HANDOFF_FILE} in diesem Ordner („${clean}“) und mach dort weiter.` : PROMPT;
}

export const isAntigravityWindow = (w) => {
  if (/antigravity/i.test(`${w?.app ?? ''} ${w?.exe ?? ''}`)) return true;
  return /(?:^|\s+[—–-]\s+)Antigravity$/i.test(String(w?.title ?? '').trim());
};

/** Extract clean workspace/project name from an Antigravity window title. */
export function projectFromAntigravityTitle(title = '') {
  const parts = String(title ?? '').split(/\s+[—–-]\s+/).map((s) => s.trim()).filter(Boolean).filter((s) => !/^antigravity$/i.test(s));
  return (parts.at(-1) || String(title ?? '').trim() || 'Antigravity').slice(0, 120);
}

/** Build clickable session choices for the HUD Antigravity & Claude Code connection pickers. */
export function buildIdePickerChoices({ kind, agWindows = [], claudeList = [], connected = false } = {}) {
  const choices = [], map = new Map();
  const addChoice = (base, val) => {
    let key = base, n = 2;
    while (map.has(key) || key === 'Verbindung trennen' || key === 'Abbrechen') key = `${base} (${n++})`;
    choices.push(key);
    map.set(key, val);
  };
  if (kind === 'antigravity') {
    for (const w of agWindows.filter(isAntigravityWindow).slice(0, 4)) {
      const proj = projectFromAntigravityTitle(w.title);
      const shortProj = proj.slice(0, 22);
      addChoice(`${shortProj} · Aktueller Chat`, { kind: 'antigravity', winId: w.id, project: proj, title: w.title || proj, newChat: false, label: shortProj });
      addChoice(`${shortProj} · Neuer Chat`, { kind: 'antigravity', winId: w.id, project: proj, title: w.title || proj, newChat: true, label: `${shortProj.slice(0, 16)} (Neu)` });
    }
  } else if (kind === 'claude-code') {
    for (const c of claudeList.slice(0, 5)) {
      const folder = c.dir ? path.basename(c.dir) : '';
      const base = `${c.title}${folder && folder !== c.title ? ` (${folder})` : ''}`.slice(0, 52);
      addChoice(base, { kind: 'claude-code', id: c.id, title: c.title, dir: c.dir || '', label: c.title.slice(0, 22) });
    }
  }
  if (connected) choices.push('Verbindung trennen');
  choices.push('Abbrechen');
  return { choices, map };
}

export function findAntigravityWindow(windows = [], dir = '', excludeIds = null) {
  const ag = (Array.isArray(windows) ? windows : []).filter(isAntigravityWindow);
  if (!dir) return ag[0] ?? null;
  const folder = path.win32.basename(String(dir)).trim().toLowerCase(); // win32 splits on both \ and /, on any OS
  const normFolder = folder.replace(/\s+/g, ' ');
  if (normFolder) {
    const matchFolder = (cand) => {
      const esc = cand.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const exact = new RegExp(`(?:^|[\\\\/\\s—])${esc}(?:$|[\\\\/\\s—])`, 'i');
      return ag.find((w) => exact.test(String(w?.title ?? '').replace(/\s+/g, ' ')))
        ?? ag.find((w) => String(w?.title ?? '').replace(/\s+/g, ' ').toLowerCase().includes(cand));
    };
    const hit = matchFolder(normFolder) ?? (folder !== normFolder ? matchFolder(folder) : null);
    if (hit) return hit;
  }
  return excludeIds ? (ag.find((w) => !excludeIds.has(w.id)) ?? null) : null;
}

export function findAntigravityControls(controls = []) {
  const list = Array.isArray(controls) ? controls : [];
  const newBtn = list.find((c) => /new\s*(conversation|chat)|start\s*new|neue\s*(konversation|unterhaltung)/i.test(String(c?.label ?? ''))) ?? null;
  const inputCtrl = list.find((c) => /chat|ask|message|prompt|eingabe|nachricht/i.test(String(c?.label ?? '')) && /edit|text|field|box/i.test(String(c?.role ?? '')))
    ?? list.find((c) => /edit|textarea|textbox/i.test(String(c?.role ?? ''))) ?? null;
  return { newBtn, inputCtrl };
}

export function shouldStartNewAntigravityChat({ existingWindow = false, inputCtrl = null, newConversation = 'auto' } = {}) {
  if (typeof newConversation === 'boolean') return newConversation;
  return !existingWindow || !inputCtrl;
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** Open/focus the matching Antigravity project window and submit the prompt in an existing or new chat. */
export async function sendPromptToAntigravity({ hands, runAct, prompt, projectDir = '', windowId = null, newConversation = 'auto', submit = true, launchIfMissing = null, waitMs = 25_000, pollMs = 350, onWindow = null, ctx = null }) {
  let beforeWins = (projectDir || windowId) ? ((await hands('windows').catch(() => null))?.windows ?? []) : [];
  let existingWin = (windowId ? beforeWins.find((w) => w.id === windowId && isAntigravityWindow(w)) : null)
    ?? (projectDir ? findAntigravityWindow(beforeWins, projectDir) : null);
  let beforeIds = new Set(beforeWins.filter(isAntigravityWindow).map((w) => w.id));

  // Minimized windows are omitted from `windows`; waking Antigravity once via `locate` lets an existing project window match before spawning another.
  if (!existingWin && (projectDir || windowId) && beforeIds.size === 0) {
    const woke = (await hands('locate', 'app:Antigravity').catch(() => null))?.window ?? null;
    if (woke) {
      beforeWins = (await hands('windows').catch(() => null))?.windows ?? [woke];
      existingWin = (windowId ? beforeWins.find((w) => w.id === windowId && isAntigravityWindow(w)) : null)
        ?? (projectDir ? findAntigravityWindow(beforeWins, projectDir) : null);
      beforeIds = new Set(beforeWins.filter(isAntigravityWindow).map((w) => w.id));
    }
  }
  if (!existingWin && launchIfMissing) await launchIfMissing();

  let win = null;
  if (!projectDir) {
    win = (await hands('locate', 'app:Antigravity').catch(() => null))?.window ?? null;
  } else if (existingWin) {
    win = (await hands('locate', `window:${existingWin.id}`).catch(() => null))?.window ?? existingWin;
  } else {
    const deadline = Date.now() + Math.max(0, waitMs);
    let lastWins = beforeWins;
    do {
      lastWins = (await hands('windows').catch(() => null))?.windows ?? [];
      win = findAntigravityWindow(lastWins, projectDir, beforeIds);
      if (win || Date.now() >= deadline) break;
      await sleep(pollMs);
    } while (true);
    // In case launching reused or switched an already-open HWND's title without creating a new window ID.
    if (!win) win = findAntigravityWindow(lastWins, projectDir);
    if (!win && beforeIds.size === 0) {
      const loc = (await hands('locate', 'app:Antigravity').catch(() => null))?.window ?? null;
      if (loc && (findAntigravityWindow([loc], projectDir) || isAntigravityWindow(loc))) win = loc;
    }
  }
  if (!win) throw new Error('Antigravity ist nicht geöffnet. Bitte zuerst das Antigravity-Projektfenster öffnen und erneut versuchen.');

  let uiRes = await hands('ui', `window:${win.id}`).catch(() => null);
  if (!existingWin && projectDir) {
    for (let i = 0; i < 6; i++) {
      const c = findAntigravityControls(uiRes?.controls);
      if (c.inputCtrl || c.newBtn) break;
      await sleep(pollMs);
      uiRes = await hands('ui', `window:${win.id}`).catch(() => null);
    }
  }
  const ctrls = uiRes?.controls ?? [];
  let { newBtn, inputCtrl } = findAntigravityControls(ctrls);
  const hadExistingWindow = Boolean(existingWin) || (!launchIfMissing && Boolean(win));
  const useNewChat = shouldStartNewAntigravityChat({ existingWindow: hadExistingWindow, inputCtrl, newConversation });
  const shortcut = process.platform === 'darwin' ? 'cmd+shift+l' : 'ctrl+shift+l';
  const done = [];
  let res;

  if (useNewChat && !inputCtrl && projectDir) {
    const openSteps = [newBtn?.id != null ? { do: 'click', id: newBtn.id } : { do: 'key', key: shortcut }, { do: 'wait', seconds: 0.4 }];
    const r1 = await runAct({ window: win.id, steps: openSteps }, ctx);
    done.push(...(r1?.done ?? []));
    ({ inputCtrl } = findAntigravityControls(r1?.controls ?? []));
    const sendSteps = [
      inputCtrl?.id != null ? { do: 'fill', field: String(inputCtrl.label || inputCtrl.id), text: prompt } : { do: 'type', text: prompt },
      ...(submit ? [{ do: 'key', key: 'return' }] : []),
    ];
    res = await runAct({ window: win.id, steps: sendSteps }, ctx);
    done.push(...(res?.done ?? []));
  } else {
    const steps = [];
    if (useNewChat) steps.push(newBtn?.id != null ? { do: 'click', id: newBtn.id } : { do: 'key', key: shortcut }, { do: 'wait', seconds: 0.4 });
    steps.push(inputCtrl?.id != null ? { do: 'fill', field: String(inputCtrl.label || inputCtrl.id), text: prompt } : { do: 'type', text: prompt });
    if (submit) steps.push({ do: 'key', key: 'return' });
    res = await runAct({ window: win.id, steps }, ctx);
    done.push(...(res?.done ?? []));
  }

  onWindow?.(res);
  return { ok: true, window: res?.window ?? win, done, useNewChat, existingWindow: Boolean(existingWin), unconfirmed: done.some((d) => /couldn't confirm the field took it/.test(d)) };
}
