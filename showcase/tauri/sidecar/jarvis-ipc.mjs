// Local authenticated loopback RPC bridge so `jarvis-mcp.mjs` (called by Antigravity or Claude Code)
// can trigger live actions inside the running Jarvis sidecar without touching external files or networks.
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';

export const IPC_FILENAME = 'jarvis-ipc.json';
const MAX_BODY = 64 * 1024;

const safeEqual = (a, b) => {
  const ba = Buffer.from(String(a ?? ''), 'utf8'), bb = Buffer.from(String(b ?? ''), 'utf8');
  return ba.length > 0 && ba.length === bb.length && crypto.timingSafeEqual(ba, bb);
};

/** Start a localhost-only token-authenticated RPC server and publish its port+token to `jarvis-ipc.json`. */
export async function createJarvisIpc({ dataDir, handlers = {} } = {}) {
  const token = crypto.randomBytes(32).toString('hex');
  const ipcFile = path.join(dataDir, IPC_FILENAME);
  const srv = http.createServer((req, res) => {
    const reply = (code, body) => {
      res.writeHead(code, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(body));
    };
    if (req.method !== 'POST' || req.url !== '/rpc') return reply(404, { ok: false, error: 'Not found' });
    if (!safeEqual(req.headers['x-jarvis-token'], token)) return reply(401, { ok: false, error: 'Unauthorized' });
    let raw = '', size = 0;
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > MAX_BODY) { reply(413, { ok: false, error: 'Payload too large' }); req.destroy(); return; }
      raw += chunk.toString('utf8');
    });
    req.on('end', async () => {
      try {
        const msg = JSON.parse(raw || '{}');
        const fn = typeof msg.action === 'string' && Object.hasOwn(handlers, msg.action) ? handlers[msg.action] : null;
        if (!fn) return reply(400, { ok: false, error: `Unknown action: ${String(msg.action ?? '')}` });
        const result = await fn(msg.params ?? {});
        reply(200, { ok: true, result });
      } catch (e) {
        reply(500, { ok: false, error: e instanceof Error ? e.message : 'Internal error' }); // the message only, never a stack
      }
    });
  });

  await new Promise((resolve, reject) => {
    srv.once('error', reject);
    srv.listen(0, '127.0.0.1', resolve);
  });
  const addr = srv.address();
  const port = typeof addr === 'object' && addr ? addr.port : 0;
  fs.mkdirSync(dataDir, { recursive: true });
  const tmp = `${ipcFile}.tmp-${process.pid}`;
  fs.writeFileSync(tmp, JSON.stringify({ port, token, pid: process.pid, startedAt: Date.now() }, null, 2), { mode: 0o600 });
  fs.renameSync(tmp, ipcFile);

  const close = async () => {
    try {
      const cur = JSON.parse(fs.readFileSync(ipcFile, 'utf8'));
      if (cur?.pid === process.pid) fs.unlinkSync(ipcFile);
    } catch {}
    await new Promise((r) => srv.close(() => r()));
  };
  return { port, token, ipcFile, close };
}

/** Call a handler on the running Jarvis sidecar via `jarvis-ipc.json`, or report `offline: true` cleanly. */
export async function callJarvisIpc({ dataDir, action, params = {}, timeoutMs = 5000 } = {}) {
  const ipcFile = path.join(dataDir, IPC_FILENAME);
  let info;
  try { info = JSON.parse(fs.readFileSync(ipcFile, 'utf8')); } catch { return { ok: false, offline: true, error: 'Jarvis Desktop läuft aktuell nicht.' }; }
  if (!info?.port || !info?.token) return { ok: false, offline: true, error: 'Jarvis IPC-Konfiguration unvollständig.' };
  try {
    const res = await fetch(`http://127.0.0.1:${info.port}/rpc`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-jarvis-token': info.token },
      body: JSON.stringify({ action, params }),
      signal: AbortSignal.timeout(timeoutMs),
    });
    const data = await res.json().catch(() => ({ ok: false, error: `HTTP ${res.status}` }));
    return data;
  } catch (e) {
    return { ok: false, offline: true, error: `Jarvis Desktop nicht erreichbar (${e?.message ?? e}).` };
  }
}
