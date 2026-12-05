// Localhost-only HTTP + WebSocket bridge routing Meta WhatsApp Cloud webhooks & Twilio Voice Media Streams.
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

/** Start local loopback-only HTTP/WS channel server (`127.0.0.1`) for WhatsApp & Twilio webhooks. */
export async function createChannelsServer({ port = 49800, whatsapp, telephony } = {}) {
  const server = http.createServer(async (req, res) => {
    const u = new URL(req.url || '/', 'http://127.0.0.1');
    try {
      if (u.pathname === '/health' && req.method === 'GET') {
        const [wa, tw] = await Promise.all([whatsapp?.status?.(), telephony?.status?.()]);
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: true, whatsapp: wa ?? null, twilio: tw ?? null }));
        return;
      }
      const rawBody = req.method === 'POST' ? await readBody(req) : Buffer.alloc(0);
      if (u.pathname === '/whatsapp/webhook' && whatsapp) {
        await whatsapp.handleHttp(req, res, rawBody);
        return;
      }
      if ((u.pathname === '/twilio/voice' || u.pathname === '/twilio/outbound') && telephony) {
        await telephony.handleVoiceWebhook({ req, res, rawBody, outbound: u.pathname === '/twilio/outbound' });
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
    if (u.pathname === '/twilio/stream' && telephony) {
      telephony.handleUpgrade(req, socket, head);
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
      telephony?.dispose?.();
      const done = new Promise((r) => server.close(() => r()));
      server.closeAllConnections(); // idle keep-alive sockets would hold close() open forever
      return done;
    },
  };
}
