// Twilio Voice Media Streams bridge: G.711 mu-law <-> 16/24 kHz PCM into Gemini Live (`createLiveBrain`) + outbound calls.
import crypto from 'node:crypto';
import { WebSocketServer } from 'ws';
import { createLiveBrain } from './livebrain.mjs';
import { checkPhoneCall, normalizeE164 } from './safety.mjs';

const TOKEN_TTL_MS = 60_000;
const OUTBOUND_COOLDOWN_MS = 60_000;

/** Tools unusable or unsafe during a headless phone call from the car. */
export const AUTO_BLOCKED_TOOLS = new Set([
  'draw', 'take_screenshot', 'see_photo', 'read_window', 'act_in_app', 'list_windows', 'area_ask', 'start_focus', 'stop_focus',
]);

const MULAW_DECODE = new Int16Array(256);
for (let i = 0; i < 256; i++) {
  const m = ~i & 0xff;
  const sign = m & 0x80;
  const exp = (m >> 4) & 0x07;
  const mant = m & 0x0f;
  const mag = ((mant << 3) + 0x84) << exp;
  MULAW_DECODE[i] = sign ? -(mag - 0x84) : (mag - 0x84);
}

/** Encode a single signed 16-bit PCM sample to ITU-T G.711 mu-law. */
export function encodeMulawSample(sample) {
  let s = Math.max(-32768, Math.min(32767, sample | 0));
  const sign = s < 0 ? 0x80 : 0x00;
  if (s < 0) s = -s;
  s = Math.min(32635, s) + 0x84;
  let exp = 7;
  for (let mask = 0x4000; (s & mask) === 0 && exp > 0; exp--, mask >>= 1) {}
  const mant = (s >> (exp + 3)) & 0x0f;
  return ~(sign | (exp << 4) | mant) & 0xff;
}

/** Decode 8 kHz mu-law bytes into 16-bit PCM Int16Array. */
export function mulawToPcm16(buf) {
  const bytes = Buffer.isBuffer(buf) ? buf : Buffer.from(buf);
  const out = new Int16Array(bytes.length);
  for (let i = 0; i < bytes.length; i++) out[i] = MULAW_DECODE[bytes[i]];
  return out;
}

/** Encode signed 16-bit PCM Int16Array into mu-law Buffer. */
export function pcm16ToMulaw(pcm) {
  const out = Buffer.allocUnsafe(pcm.length);
  for (let i = 0; i < pcm.length; i++) out[i] = encodeMulawSample(pcm[i]);
  return out;
}

/** Upsample 8 kHz PCM16 to 16 kHz PCM16 via linear interpolation for Gemini Live input. */
export function upsample8kTo16k(pcm8) {
  if (!pcm8.length) return new Int16Array(0);
  const out = new Int16Array(pcm8.length * 2);
  for (let i = 0; i < pcm8.length; i++) {
    const a = pcm8[i];
    const b = i + 1 < pcm8.length ? pcm8[i + 1] : a;
    out[i * 2] = a;
    out[i * 2 + 1] = ((a + b) >> 1);
  }
  return out;
}

/** Downsample 24 kHz PCM16 to 8 kHz PCM16 using 3-tap box anti-aliasing filter. */
export function downsample24kTo8k(pcm24) {
  const n = Math.floor(pcm24.length / 3);
  const out = new Int16Array(n);
  for (let i = 0; i < n; i++) {
    const j = i * 3;
    out[i] = Math.round((pcm24[j] + pcm24[j + 1] + pcm24[j + 2]) / 3);
  }
  return out;
}

/** Split mu-law Buffer into Twilio 20ms packets (160 bytes at 8 kHz). */
export function chunkMulawFrames(buf, frameSize = 160) {
  const out = [];
  for (let off = 0; off < buf.length; off += frameSize) {
    out.push(buf.subarray(off, off + frameSize));
  }
  return out;
}

export const escapeXml = (s) => String(s ?? '').replace(/[<>&'"]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', "'": '&apos;', '"': '&quot;' }[c]));

export const twimlConnectStream = ({ wsUrl, sayBefore = '' } = {}) =>
  `<?xml version="1.0" encoding="UTF-8"?><Response>${sayBefore ? `<Say language="de-DE">${escapeXml(sayBefore)}</Say>` : ''}<Connect><Stream url="${escapeXml(wsUrl)}"/></Connect></Response>`;

export const twimlSayHangup = (msg) =>
  `<?xml version="1.0" encoding="UTF-8"?><Response><Say language="de-DE">${escapeXml(msg)}</Say><Hangup/></Response>`;

/** Timing-safe validation of Twilio `X-Twilio-Signature` header (`HMAC-SHA1(authToken, url + sortedParams)`). */
export function validateTwilioSignature({ authToken, signature, url, params = {} } = {}) {
  const tok = String(authToken ?? '').trim();
  if (!tok) return true;
  const sig = String(signature ?? '').trim();
  if (!sig || !url) return false;
  let data = String(url);
  for (const k of Object.keys(params).sort()) data += `${k}${params[k] ?? ''}`;
  const expected = crypto.createHmac('sha1', tok).update(data, 'utf8').digest('base64');
  const ba = Buffer.from(sig, 'utf8'), bb = Buffer.from(expected, 'utf8');
  return ba.length > 0 && ba.length === bb.length && crypto.timingSafeEqual(ba, bb);
}

/** Create Twilio Voice Media Streams bridge backed directly by `createLiveBrain`. */
export function createTelephonyBridge({ secrets, getConfig, getGeminiKey, tools, system, speechLang = 'de-DE', model, voice, liveConnect, fetchImpl = fetch, onLog = () => {} } = {}) {
  const wss = new WebSocketServer({ noServer: true });
  const pendingTokens = new Map();
  const activeCalls = new Set();
  let lastOutboundAt = 0;

  const pruneTokens = () => {
    const now = Date.now();
    for (const [t, v] of pendingTokens) if (v.expiresAt <= now) pendingTokens.delete(t);
  };

  function issueStreamToken(callSid, purpose = '') {
    pruneTokens();
    const token = crypto.randomBytes(24).toString('hex');
    pendingTokens.set(token, { callSid: String(callSid || ''), purpose, expiresAt: Date.now() + TOKEN_TTL_MS });
    return token;
  }

  function consumeStreamToken(token) {
    pruneTokens();
    const entry = pendingTokens.get(token);
    if (!entry) return null;
    pendingTokens.delete(token);
    return entry;
  }

  async function loadCreds() {
    const cfg = getConfig?.() ?? {};
    const sid = await secrets?.get?.('twilio-account-sid').catch(() => null);
    const authToken = await secrets?.get?.('twilio-auth-token').catch(() => null);
    return {
      sid: String(sid ?? '').trim(),
      authToken: String(authToken ?? '').trim(),
      twilioPhone: normalizeE164(cfg.twilioPhoneNumber),
      ownerPhone: normalizeE164(cfg.ownerPhone),
      allowedNumbers: [cfg.ownerPhone, ...(cfg.allowedNumbers ?? [])].map(normalizeE164).filter(Boolean),
      publicBaseUrl: String(cfg.publicBaseUrl ?? '').trim().replace(/\/+$/, ''),
    };
  }

  const carTools = () => {
    const all = typeof tools === 'function' ? tools() : (Array.isArray(tools) ? tools : []);
    return all.filter((t) => !AUTO_BLOCKED_TOOLS.has(t.name));
  };

  async function handleVoiceWebhook({ req, res, rawBody = Buffer.alloc(0), outbound = false } = {}) {
    const creds = await loadCreds();
    const params = Object.fromEntries(new URLSearchParams(rawBody.toString('utf8')));
    const baseUrl = creds.publicBaseUrl || `https://${req.headers.host || '127.0.0.1'}`;
    const fullUrl = `${baseUrl}${req.url || (outbound ? '/twilio/outbound' : '/twilio/voice')}`;

    // Without the auth token nothing can prove a call came from Twilio, so none is taken.
    if (!creds.authToken || !validateTwilioSignature({ authToken: creds.authToken, signature: req.headers['x-twilio-signature'], url: fullUrl, params })) {
      res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Forbidden');
      return;
    }
    if (creds.sid && params.AccountSid && params.AccountSid !== creds.sid) {
      res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Account mismatch');
      return;
    }
    if (!outbound) {
      const caller = normalizeE164(params.From);
      if (!caller || !creds.allowedNumbers.includes(caller)) { // no allowed numbers: nobody gets through
        res.writeHead(200, { 'Content-Type': 'text/xml; charset=utf-8' });
        res.end(twimlSayHangup('Diese Nummer ist für Jarvis nicht freigeschaltet.'));
        return;
      }
    }
    const callSid = String(params.CallSid ?? `call-${Date.now()}`);
    const u = new URL(req.url || '/', 'http://127.0.0.1');
    const purpose = outbound ? String(u.searchParams.get('reason') ?? '') : '';
    const token = issueStreamToken(callSid, purpose);
    const wsUrl = `${baseUrl.replace(/^http/i, 'ws')}/twilio/stream?token=${encodeURIComponent(token)}`;
    res.writeHead(200, { 'Content-Type': 'text/xml; charset=utf-8' });
    res.end(twimlConnectStream({ wsUrl }));
  }

  function handleUpgrade(req, socket, head) {
    const u = new URL(req.url || '/', 'http://127.0.0.1');
    const token = String(u.searchParams.get('token') ?? '');
    const grant = consumeStreamToken(token);
    if (!grant) {
      socket.write('HTTP/1.1 401 Unauthorized\r\nConnection: close\r\n\r\n');
      socket.destroy();
      return;
    }
    wss.handleUpgrade(req, socket, head, (ws) => attachSocket(ws, grant));
  }

  async function attachSocket(ws, grant) {
    let brain = null, streamSid = '', closed = false;
    const callKey = grant.callSid || `call-${Date.now()}`;
    activeCalls.add(callKey);
    const cleanup = () => {
      if (closed) return;
      closed = true;
      activeCalls.delete(callKey);
      try { brain?.stop?.(); } catch {}
    };
    ws.on('close', cleanup);
    ws.on('error', cleanup);
    // Listen at once: Twilio sends `start` (with the streamSid) right away, before the brain is up.
    let ready = false;
    ws.on('message', (raw) => {
      let msg;
      try { msg = JSON.parse(String(raw)); } catch { return; }
      if (msg.event === 'start') {
        streamSid = String(msg.start?.streamSid ?? '');
        onLog('twilio_stream_start', { streamSid, callSid: msg.start?.callSid });
      } else if (msg.event === 'media' && msg.media?.payload && ready) {
        const pcm8 = mulawToPcm16(Buffer.from(msg.media.payload, 'base64'));
        const pcm16 = upsample8kTo16k(pcm8);
        brain.pushAudio(Buffer.from(pcm16.buffer, pcm16.byteOffset, pcm16.byteLength).toString('base64'));
      } else if (msg.event === 'stop') {
        cleanup();
      }
    });

    try {
      const [key] = await (getGeminiKey?.() ?? Promise.resolve([null]));
      if (!key) { ws.close(1011, 'Gemini key missing'); return; }
      const sendWs = (obj) => { if (ws.readyState === 1) ws.send(JSON.stringify(obj)); };

      brain = createLiveBrain({
        key,
        ...(typeof model === 'function' ? { model: model() } : model ? { model } : {}),
        ...(typeof voice === 'function' ? { voice: voice() } : voice ? { voice } : {}),
        ...(liveConnect ? { connect: liveConnect(key) } : {}),
        tools: carTools,
        system: () => {
          const base = typeof system === 'function' ? system() : String(system ?? '');
          const ctx = grant.purpose ? `\nTelefonat-Anlass (ausgehender Rückruf): ${grant.purpose}` : '\nDies ist ein freies Telefongespräch aus dem Auto: antworte knapp, natürlich und ohne Befehls-Syntax.';
          return `${base}${ctx}`;
        },
        speechLang,
        emit: (ev) => {
          if (ev.type === 'audio' && ev.pcm && streamSid) {
            const pcm24 = new Int16Array(Buffer.from(ev.pcm, 'base64').buffer);
            const mulaw = pcm16ToMulaw(downsample24kTo8k(pcm24));
            for (const frame of chunkMulawFrames(mulaw, 160)) {
              sendWs({ event: 'media', streamSid, media: { payload: frame.toString('base64') } });
            }
          } else if (ev.type === 'interrupted' && streamSid) {
            sendWs({ event: 'clear', streamSid });
          } else if (ev.type === 'error') {
            onLog('twilio_brain_error', { reason: ev.reason, message: ev.message });
            try { ws.close(1011, 'Brain error'); } catch {}
          }
        },
      });
      await brain.start();
      ready = true;
    } catch (err) {
      onLog('twilio_ws_error', { error: err?.message ?? String(err) });
      cleanup();
      try { ws.close(1011, 'Init failed'); } catch {}
      return;
    }
  }

  /** Initiate an authenticated outbound Twilio voice call strictly to the configured `ownerPhone`. */
  async function placeCall({ reason = '', to = '' } = {}) {
    const creds = await loadCreds();
    const chk = checkPhoneCall({ to, ownerPhone: creds.ownerPhone });
    if (chk.level === 'block') throw new Error(chk.reason);
    if (!creds.sid || !creds.authToken || !creds.twilioPhone || !creds.publicBaseUrl) {
      throw new Error('Twilio-Telefonie unvollständig konfiguriert (SID, Token, Twilio-Nummer und Tunnel-URL nötig).');
    }
    if (activeCalls.size > 0) throw new Error('Es läuft bereits ein aktives Jarvis-Telefonat.');
    const now = Date.now();
    if (now - lastOutboundAt < OUTBOUND_COOLDOWN_MS) {
      throw new Error('Bitte kurz warten, bevor der nächste automatische Anruf gestartet wird.');
    }
    lastOutboundAt = now;
    const targetUrl = `${creds.publicBaseUrl}/twilio/outbound${reason ? `?reason=${encodeURIComponent(String(reason).slice(0, 200))}` : ''}`;
    const body = new URLSearchParams({ To: chk.to, From: creds.twilioPhone, Url: targetUrl });
    const auth = Buffer.from(`${creds.sid}:${creds.authToken}`).toString('base64');
    const res = await fetchImpl(`https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(creds.sid)}/Calls.json`, {
      method: 'POST',
      headers: { Authorization: `Basic ${auth}`, 'Content-Type': 'application/x-www-form-urlencoded' },
      body: body.toString(),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data?.message || `Twilio HTTP ${res.status}`);
    onLog('twilio_call_placed', { sid: data?.sid ?? null, to: chk.to });
    return { ok: true, callSid: data?.sid ?? null, to: chk.to };
  }

  return {
    handleVoiceWebhook,
    handleUpgrade,
    placeCall,
    issueStreamToken,
    consumeStreamToken,
    inCall: () => activeCalls.size > 0,
    status: async () => {
      const c = await loadCreds();
      return {
        configured: Boolean(c.sid && c.authToken && c.twilioPhone && c.ownerPhone && c.publicBaseUrl),
        ownerPhone: c.ownerPhone,
        twilioPhone: c.twilioPhone,
        publicBaseUrl: c.publicBaseUrl,
        activeCalls: activeCalls.size,
      };
    },
    // ws's close() leaves open calls running: end them, or the server never finishes closing.
    dispose: () => { try { for (const c of wss.clients) c.terminate(); wss.close(); } catch {} },
  };
}
