// In-process A2A event bus + localhost-only JSON-RPC 2.0 & SSE adapter (`contracts/a2a-bus-contract.md`).
import { randomUUID } from 'node:crypto';
import { EventEmitter } from 'node:events';
import http from 'node:http';
import { z } from 'zod';

export const BUS_EVENTS = ['task.dispatched', 'task.progress', 'task.checkpoint', 'task.handoff', 'task.finished', 'connector.updated'];
const LOOPBACK_HOSTS = new Set(['127.0.0.1', 'localhost', '::1', '[::1]']);
const MAX_BODY = 1024 * 1024;

export const AgentCardSchema = z.object({
  id: z.string().regex(/^[a-z0-9-]+$/),
  label: z.string().min(1),
  capabilities: z.array(z.string()).default([]),
  localOnly: z.boolean().default(false),
  costPer1kEur: z.object({ input: z.number().nonnegative(), output: z.number().nonnegative() }).default({ input: 0, output: 0 }),
  health: z.enum(['green', 'yellow', 'red']).default('green'),
});

export const ConnectorNodeSchema = z.object({
  id: z.string().regex(/^[a-z0-9-]+$/), kind: z.enum(['connector', 'memory', 'board', 'agent', 'mcp']).default('connector'),
  label: z.string().min(1), enabled: z.boolean().default(true), health: z.enum(['green', 'yellow', 'red', 'gray']).default('green'),
  circuitState: z.enum(['closed', 'half_open', 'open']).default('closed'), statusMessage: z.string().default(''),
  metrics: z.object({ latencyMs: z.number().default(0), failures: z.number().default(0), spentEur: z.number().default(0) }).default({ latencyMs: 0, failures: 0, spentEur: 0 }),
  quickActions: z.array(z.object({ id: z.string(), label: z.string() })).default([]),
});

/** Format a single Server-Sent Event frame for Command-Center subscribers. */
export const formatSseEvent = (event, data) => `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;

/** Run an `AgentStream`-producing agent (`ClaudeCodeAgent`/`CodexAgent`) and forward events to the bus. */
export async function runStreamAdapter(agent, task, { onProgress, signal } = {}) {
  agent.setSignal?.(signal);
  const promptText = `${task.cardId} [${task.worktreePath}]: ${task.goal || 'Execute assigned card task.'}`;
  let summary = '', errorMsg = null, rateLimited = false;
  for await (const e of agent.prompt(promptText)) {
    if (e.type === 'text_delta' && e.text) summary += e.text;
    else if (e.type === 'turn_end') onProgress?.({ step: 'turn_end', usage: e.usage });
    else if (e.type === 'retry' && e.reason === 'rate_limit') rateLimited = true;
    else if (e.type === 'error') errorMsg = e.error?.message ?? String(e.error ?? 'Agent error');
  }
  if (signal?.aborted) return { status: 'cancelled' };
  if (rateLimited) return { status: 'handoff_requested', mode: 'emergency_deterministic', reason: 'rate_limit' };
  if (errorMsg) return { status: 'failed', error: errorMsg };
  return { status: 'completed', summary: summary.trim() };
}

/** Create an in-process A2A bus with declarative agent & connector registries and localhost JSON-RPC/SSE. */
export function createA2ABus({ limits = {} } = {}) {
  const emitter = new EventEmitter();
  const agents = new Map();
  const connectors = new Map();
  const activeControllers = new Map();

  function registerAgent({ card, execute }) {
    if (typeof execute !== 'function') throw new TypeError('Agent execute must be a function');
    const valid = AgentCardSchema.parse(card);
    agents.set(valid.id, { card: valid, execute });
    return valid;
  }

  function loadAgentManifests(manifests = [], runnerFactory) {
    return manifests.map((m) => registerAgent({ card: m, execute: m.execute ?? runnerFactory(m) }));
  }

  function registerConnector(node) {
    const valid = ConnectorNodeSchema.parse(node);
    const saved = { ...valid, health: valid.enabled ? valid.health : 'gray', _baseHealth: valid.health === 'gray' ? 'green' : valid.health };
    connectors.set(saved.id, saved);
    emitter.emit('connector.updated', toConnectorView(saved));
    return toConnectorView(saved);
  }

  const toConnectorView = ({ _baseHealth, ...rest }) => rest;
  function toggleConnector(id, enabled) {
    const cur = connectors.get(id);
    if (!cur) throw new Error(`Unknown connector: ${id}`);
    cur.enabled = Boolean(enabled);
    cur.health = cur.enabled ? cur._baseHealth : 'gray';
    const view = toConnectorView(cur);
    emitter.emit('connector.updated', view);
    return view;
  }

  const listConnectors = () => [...connectors.values()].map(toConnectorView);
  const listAgents = () => [...agents.values()].map((entry) => ({ ...entry.card }));
  const on = (event, fn) => { emitter.on(event, fn); return () => emitter.off(event, fn); };

  async function dispatchTask({ card, worktreePath, agentId, signal, onHandoff } = {}) {
    const chain = Array.isArray(card?.assignedChain) && card.assignedChain.length ? card.assignedChain : [agentId];
    let idx = agentId ? Math.max(0, chain.indexOf(agentId)) : 0;
    const taskId = randomUUID();
    const ac = new AbortController();
    activeControllers.set(taskId, ac);
    const onAbort = () => ac.abort();
    signal?.addEventListener('abort', onAbort, { once: true });

    let task = {
      taskId, cardId: card?.id ?? 'TASK-000', agentId: chain[idx],
      state: 'queued', worktreePath: String(worktreePath ?? ''),
      contextSignals: { apiPct: null, heuristicPct: 0, limitActive: false },
    };

    try {
      while (idx < chain.length) {
        const curAgent = chain[idx];
        const runner = agents.get(curAgent);
        if (!runner) throw new Error(`Agent "${curAgent}" is not registered on A2A bus`);
        task = { ...task, agentId: curAgent, state: 'running' };
        emitter.emit('task.dispatched', { taskId, cardId: task.cardId, agentId: curAgent, worktreePath: task.worktreePath });

        const onProgress = (info = {}) => {
          if (typeof info.tokensPct === 'number') task.contextSignals.apiPct = info.tokensPct;
          emitter.emit('task.progress', { taskId, step: info.step ?? '', contextSignals: { ...task.contextSignals }, files: info.files ?? [] });
        };
        const onCheckpoint = (cp = {}) => emitter.emit('task.checkpoint', { taskId, ...cp });

        const res = await runner.execute(task, { onProgress, onCheckpoint, signal: ac.signal, limits });
        if (ac.signal.aborted || res?.status === 'cancelled') {
          task = { ...task, state: 'cancelled' };
          emitter.emit('task.finished', { taskId, cardId: task.cardId, status: 'cancelled', error: null });
          return task;
        }
        if (res?.status === 'handoff_requested' && idx + 1 < chain.length) {
          const nextAgent = chain[++idx];
          const info = { taskId, cardId: task.cardId, fromAgent: curAgent, toAgent: nextAgent, mode: res.mode ?? 'graceful', reason: res.reason ?? 'context_80pct' };
          task = { ...task, state: 'handoff_requested' };
          emitter.emit('task.handoff', info);
          if (onHandoff) await onHandoff(info);
          continue;
        }
        const finalState = res?.status === 'completed' ? 'completed' : 'failed';
        task = { ...task, state: finalState, summary: res?.summary ?? '', entryPoint: res?.entryPoint ?? null };
        emitter.emit('task.finished', { taskId, cardId: task.cardId, status: finalState, error: res?.error ?? null });
        return task;
      }
      task = { ...task, state: 'failed' };
      emitter.emit('task.finished', { taskId, cardId: task.cardId, status: 'failed', error: 'No remaining agent in chain' });
      return task;
    } finally {
      signal?.removeEventListener('abort', onAbort);
      activeControllers.delete(taskId);
    }
  }

  const rpcRoutes = {
    'agent.list': () => listAgents(),
    'connector.list': () => listConnectors(),
    'connector.toggle': (p) => toggleConnector(p?.id, p?.enabled),
    'task.dispatch': (p) => dispatchTask(p ?? {}),
    'task.cancel': (p) => { const ac = activeControllers.get(p?.taskId); if (ac) ac.abort(); return { cancelled: Boolean(ac) }; },
  };
  async function handleJsonRpc(req) {
    const id = req?.id ?? null, fn = rpcRoutes[req?.method];
    if (!fn) return { jsonrpc: '2.0', id, error: { code: -32601, message: `Unknown method: ${req?.method}` } };
    try { return { jsonrpc: '2.0', id, result: await fn(req.params) }; }
    catch (err) { return { jsonrpc: '2.0', id, error: { code: -32000, message: err.message } }; }
  }

  async function startLocalServer({ host = '127.0.0.1', port = 0 } = {}) {
    if (!LOOPBACK_HOSTS.has(host)) throw new Error(`A2A server binds strictly to loopback, refused "${host}"`);
    const sseClients = new Set();
    const server = http.createServer((req, res) => {
      // Browsers send Origin on every cross-site request: a web page must never reach the bus. Local clients send none.
      if (req.headers.origin) return void res.writeHead(403).end();
      if (req.method === 'GET' && req.url === '/events') {
        res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-cache', connection: 'keep-alive' });
        res.write(': ok\n\n'); sseClients.add(res);
        const offs = BUS_EVENTS.map((ev) => on(ev, (p) => res.write(formatSseEvent(ev, p))));
        req.on('close', () => { sseClients.delete(res); offs.forEach((off) => off()); });
      } else if (req.method === 'POST' && req.url === '/') {
        // JSON only: a form or text/plain post (no preflight) is refused.
        if (!/^application\/json\b/i.test(req.headers['content-type'] || '')) return void res.writeHead(415).end();
        const chunks = [];
        let size = 0;
        req.on('data', (c) => {
          size += c.length;
          if (size > MAX_BODY) { res.writeHead(413).end(); req.destroy(); } else chunks.push(c);
        });
        req.on('end', async () => {
          if (size > MAX_BODY) return;
          let body = null; try { body = JSON.parse(Buffer.concat(chunks).toString('utf8')); } catch {}
          const reply = body ? await handleJsonRpc(body) : { jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error' } };
          res.writeHead(200, { 'content-type': 'application/json' }); res.end(JSON.stringify(reply));
        });
      } else res.writeHead(404).end();
    });
    await new Promise((resolve, reject) => { server.once('error', reject); server.listen(port, host, resolve); });
    const actualPort = server.address()?.port ?? port;
    const close = () => { for (const c of sseClients) try { c.end(); } catch {} server.closeAllConnections?.(); return new Promise((r) => server.close(r)); };
    return { server, port: actualPort, url: `http://${host}:${actualPort}`, close };
  }

  return { registerAgent, loadAgentManifests, listAgents, registerConnector, toggleConnector, listConnectors, on, dispatchTask, handleJsonRpc, formatSseEvent, startLocalServer };
}
