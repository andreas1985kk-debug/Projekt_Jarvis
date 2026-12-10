// Localhost-only HTTP + WebSocket bridge routing WhatsApp Cloud API webhooks & mobile Browser-Live-Call.
import http from 'node:http';

const MAX_WEBHOOK_BODY = 256 * 1024;

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on('data', (c) => {
      size += c.length;
      if (size > MAX_WEBHOOK_BODY) { req.destroy(); reject(new Error('Payload too large')); return; }
      chunks.push(c);
    });
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}

/** Start local loopback-only HTTP/WS channel server (`127.0.0.1`) for WhatsApp & free Browser-Live-Call. */
export async function createChannelsServer({ port = 49800, whatsapp, webcall } = {}) {
  const server = http.createServer(async (req, res) => {
    const u = new URL(req.url || '/', 'http://127.0.0.1');
    try {
      if (u.pathname === '/health' && req.method === 'GET') {
        const [wa, wc] = await Promise.all([whatsapp?.status?.(), webcall?.status?.()]);
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: true, whatsapp: wa ?? null, webcall: wc ?? null }));
        return;
      }
      if (u.pathname === '/call' && req.method === 'GET' && webcall) {
        await webcall.handleHttp(req, res);
        return;
      }
      const rawBody = req.method === 'POST' ? await readBody(req) : Buffer.alloc(0);
      if (u.pathname === '/whatsapp/webhook' && whatsapp) {
        await whatsapp.handleHttp(req, res, rawBody);
        return;
      }
      res.writeHead(404, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ok: false, error: 'Not found' }));
    } catch (err) {
      // Webhook callers are outside: they get a fixed message, the details stay in our log.
      const tooBig = err?.message === 'Payload too large';
      if (!tooBig) console.error('[channels]', u.pathname, err);
      if (!res.headersSent) {
        res.writeHead(tooBig ? 413 : 500, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: false, error: tooBig ? 'Payload too large' : 'Internal error' }));
      }
    }
  });

  server.on('upgrade', (req, socket, head) => {
    const u = new URL(req.url || '/', 'http://127.0.0.1');
    if (u.pathname === '/call/stream' && webcall) {
      webcall.handleUpgrade(req, socket, head);
      return;
    }
    socket.write('HTTP/1.1 404 Not Found\r\nConnection: close\r\n\r\n');
    socket.destroy();
  });

  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, '127.0.0.1', resolve);
  });
  const addr = server.address();
  return {
    port: typeof addr === 'object' && addr ? addr.port : port,
    close: () => {
      webcall?.dispose?.();
      const done = new Promise((r) => server.close(() => r()));
      server.closeAllConnections(); // idle keep-alive sockets would hold close() open forever
      return done;
    },
  };
}
