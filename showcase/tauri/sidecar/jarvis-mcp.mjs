// MCP stdio server (`jarvis-mcp`) so Antigravity IDE and Claude Code can talk directly to Jarvis:
// status, spoken announcements, desktop Matrix-ticker messages, Kanban cards, reminders, and Live-Gadgets.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';
import { DATA_DIR } from './datadir.mjs';
import { callJarvisIpc } from './jarvis-ipc.mjs';
import { createCard, listCards } from './kanban.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
export const MCP_PROTOCOL_VERSION = '2024-11-05';

export function resolveBoardDir({ env = process.env, here = HERE } = {}) {
  if (env.JARVIS_BOARD_DIR) return path.resolve(env.JARVIS_BOARD_DIR);
  let cur = env.JARVIS_REPO_ROOT ? path.resolve(env.JARVIS_REPO_ROOT) : here;
  for (let i = 0; i < 8; i++) {
    if (fs.existsSync(path.join(cur, 'projects', 'board')) || fs.existsSync(path.join(cur, 'showcase', 'tauri', 'sidecar'))) {
      return path.join(cur, 'projects', 'board');
    }
    const up = path.dirname(cur);
    if (up === cur) break;
    cur = up;
  }
  return path.join(os.homedir(), 'Jarvis', 'projects', 'board');
}

export const MCP_TOOLS = [
  {
    name: 'jarvis_status',
    description: 'Get live status of Jarvis Desktop (active model, voice on/off, running background agents, live gadgets) plus local Kanban board summary.',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
  },
  {
    name: 'jarvis_speak',
    description: 'Make Jarvis show a speech bubble and speak a short message aloud when voice output is enabled.',
    inputSchema: {
      type: 'object',
      properties: {
        text: { type: 'string', description: 'Short message for Jarvis to say.' },
        mood: { type: 'string', enum: ['happy', 'hype', 'concerned', 'remind'], description: 'Optional mood.' },
      },
      required: ['text'],
      additionalProperties: false,
    },
  },
  {
    name: 'jarvis_desktop_ticker',
    description: 'Display dynamic Matrix/Computer-style text on the Jarvis Live-Wallpaper desktop (and optional centered banner). Pass text="" to clear.',
    inputSchema: {
      type: 'object',
      properties: {
        text: { type: 'string', description: 'Ticker text to display (empty string clears manual ticker).' },
        headline: { type: 'string', description: 'Optional centered celebration headline (e.g. "BUILD GRÜN!").' },
        badge: { type: 'string', description: 'Optional small header label (e.g. "ANTIGRAVITY // SYNC").' },
        celebration: { type: 'boolean', description: 'Show big centered desktop animation when true.' },
      },
      required: ['text'],
      additionalProperties: false,
    },
  },
  {
    name: 'jarvis_kanban_list',
    description: 'List Kanban cards on Jarvis Command Center (works even when Jarvis Desktop is closed).',
    inputSchema: {
      type: 'object',
      properties: { includeAgents: { type: 'boolean', description: 'Include live Jarvis background agents when running.' } },
      additionalProperties: false,
    },
  },
  {
    name: 'jarvis_kanban_create',
    description: 'Create a new TASK-xxx Kanban card on Jarvis Command Center.',
    inputSchema: {
      type: 'object',
      properties: {
        id: { type: 'string', description: 'Optional TASK-001 style ID; auto-generated if omitted.' },
        title: { type: 'string', description: 'Short task title.' },
        goal: { type: 'string', description: 'Detailed task goal.' },
        acceptanceCriteria: { type: 'array', items: { type: 'string' }, description: 'Acceptance criteria bullets.' },
      },
      required: ['title', 'goal'],
      additionalProperties: false,
    },
  },
  {
    name: 'jarvis_reminder_add',
    description: 'Save a reminder or commitment in the running Jarvis assistant.',
    inputSchema: {
      type: 'object',
      properties: {
        text: { type: 'string', description: 'What to remember.' },
        due: { type: 'string', description: 'Optional due time (e.g. "in 30m", "2026-12-05T09:00").' },
        repeat: { type: 'string', description: 'Optional repeat rule (e.g. "daily", "weekdays").' },
      },
      required: ['text'],
      additionalProperties: false,
    },
  },
  {
    name: 'jarvis_toggle_gadget',
    description: 'Enable/disable a Jarvis Live-Gadget (e.g. fc-bayern-live) or trigger a goal celebration preview.',
    inputSchema: {
      type: 'object',
      properties: {
        id: { type: 'string', description: 'Gadget ID (e.g. "fc-bayern-live").' },
        enabled: { type: 'boolean', description: 'Turn gadget on or off.' },
        testTeam: { type: 'string', enum: ['bayern', 'opponent'], description: 'Optional live test trigger.' },
      },
      required: ['id'],
      additionalProperties: false,
    },
  },
  {
    name: 'jarvis_ask_chat',
    description: 'Send a task or question directly into the running Jarvis assistant loop (e.g. desktop/browser/voice tasks).',
    inputSchema: {
      type: 'object',
      properties: { prompt: { type: 'string', description: 'Prompt for Jarvis to execute.' } },
      required: ['prompt'],
      additionalProperties: false,
    },
  },
];

async function nextTaskId(boardDir) {
  const cards = await listCards(boardDir).catch(() => []);
  const nums = cards.map((c) => Number(/^TASK-(\d+)$/.exec(c.id)?.[1] ?? 0));
  const n = (nums.length ? Math.max(...nums) : 0) + 1;
  return `TASK-${String(n).padStart(3, '0')}`;
}

/** Execute one `tools/call` against local Kanban files and/or the running Jarvis IPC bridge. */
export async function executeJarvisMcpTool(name, args = {}, { dataDir = DATA_DIR, boardDir = resolveBoardDir(), callIpc = callJarvisIpc } = {}) {
  const rpc = (action, params = {}) => callIpc({ dataDir, action, params });
  if (name === 'jarvis_status') {
    const [ipcRes, cards] = await Promise.all([rpc('status'), listCards(boardDir).catch(() => [])]);
    return {
      running: !!ipcRes?.ok,
      ...(ipcRes?.ok ? ipcRes.result : { offlineNote: ipcRes?.error }),
      kanban: { boardDir, cardCount: cards.length, cards: cards.map((c) => ({ id: c.id, title: c.title, status: c.status })) },
    };
  }
  if (name === 'jarvis_kanban_list') {
    const cards = await listCards(boardDir).catch(() => []);
    const live = args.includeAgents !== false ? await rpc('agents') : null;
    return { boardDir, cards, ...(live?.ok ? { liveAgents: live.result } : {}) };
  }
  if (name === 'jarvis_kanban_create') {
    const id = args.id || (await nextTaskId(boardDir));
    const criteria = Array.isArray(args.acceptanceCriteria) && args.acceptanceCriteria.length ? args.acceptanceCriteria : [String(args.title || 'Fertigstellen')];
    const card = await createCard({ id, title: String(args.title), goal: String(args.goal), acceptanceCriteria: criteria }, boardDir);
    await rpc('board_refresh').catch(() => {});
    return { created: card, boardDir };
  }
  const map = {
    jarvis_speak: ['speak', { text: String(args.text ?? ''), mood: args.mood || 'happy' }],
    jarvis_desktop_ticker: ['desktop_ticker', { text: String(args.text ?? ''), headline: args.headline, badge: args.badge, celebration: !!args.celebration }],
    jarvis_reminder_add: ['reminder_add', { text: String(args.text ?? ''), due: args.due, repeat: args.repeat }],
    jarvis_toggle_gadget: ['toggle_gadget', { id: String(args.id ?? ''), enabled: args.enabled, testTeam: args.testTeam }],
    jarvis_ask_chat: ['ask_chat', { prompt: String(args.prompt ?? '') }],
  };
  const hit = map[name];
  if (!hit) throw new Error(`Unknown tool: ${name}`);
  const r = await rpc(hit[0], hit[1]);
  if (!r?.ok) throw new Error(r?.error || 'Jarvis Desktop nicht erreichbar.');
  return r.result;
}

/** Handle one JSON-RPC 2.0 MCP request line and return a response object (or null for notifications). */
export async function handleMcpRequest(req, deps = {}) {
  if (!req || typeof req !== 'object') return null;
  const { id, method, params } = req;
  if (id === undefined && String(method ?? '').startsWith('notifications/')) return null;
  const ok = (result) => (id === undefined ? null : { jsonrpc: '2.0', id, result });
  const fail = (code, message) => (id === undefined ? null : { jsonrpc: '2.0', id, error: { code, message } });

  if (method === 'initialize') {
    return ok({
      protocolVersion: MCP_PROTOCOL_VERSION,
      capabilities: { tools: {} },
      serverInfo: { name: 'jarvis-mcp', version: '0.8.0' },
    });
  }
  if (method === 'ping') return ok({});
  if (method === 'tools/list') return ok({ tools: MCP_TOOLS });
  if (method === 'tools/call') {
    try {
      const out = await executeJarvisMcpTool(String(params?.name ?? ''), params?.arguments ?? {}, deps);
      return ok({ content: [{ type: 'text', text: JSON.stringify(out, null, 2) }] });
    } catch (e) {
      return ok({ isError: true, content: [{ type: 'text', text: String(e?.message ?? e) }] });
    }
  }
  return fail(-32601, `Method not found: ${String(method ?? '')}`);
}

export function buildMcpEntry({ scriptPath = fileURLToPath(import.meta.url), nodePath = process.execPath } = {}) {
  return { command: nodePath, args: [scriptPath] };
}

/** Run the stdio MCP loop when invoked directly (skipped on unit-test import). */
export function startStdioMcpServer(deps = {}) {
  const rl = createInterface({ input: process.stdin, crlfDelay: Infinity });
  rl.on('line', async (line) => {
    const trimmed = line.trim();
    if (!trimmed) return;
    let msg;
    try { msg = JSON.parse(trimmed); } catch { return; }
    const res = await handleMcpRequest(msg, deps);
    if (res) process.stdout.write(`${JSON.stringify(res)}\n`);
  });
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));
if (isMain) {
  if (process.argv.includes('--print-config')) {
    console.log(JSON.stringify({ mcpServers: { jarvis: buildMcpEntry() } }, null, 2));
  } else {
    startStdioMcpServer();
  }
}
