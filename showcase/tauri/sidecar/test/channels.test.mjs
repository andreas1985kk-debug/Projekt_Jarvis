// WhatsApp Cloud API & Twilio Voice Media Streams integration tests (loopback HTTP + WS).
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import WebSocket from 'ws';
import { createWhatsappBridge, extractWhatsappMessages, verifyWhatsappChallenge, verifyWhatsappSignature } from '../whatsapp-bridge.mjs';
import {
  AUTO_BLOCKED_TOOLS, chunkMulawFrames, createTelephonyBridge, downsample24kTo8k,
  mulawToPcm16, pcm16ToMulaw, upsample8kTo16k, validateTwilioSignature,
} from '../telephony-bridge.mjs';
import { createChannelsServer } from '../channels-server.mjs';
import { createTools } from '../tools.mjs';

function makeSecrets(map = {}) {
  return {
    async get(k) { return map[k] ?? null; },
    async set(k, v) { map[k] = v; },
    async delete(k) { delete map[k]; },
  };
}

// 1. ITU-T G.711 mu-law + resampling codec verification
{
  const orig = new Int16Array([0, 400, -400, 3200, -3200, 12000, -12000]);
  const mu = pcm16ToMulaw(orig);
  assert.equal(mu.length, orig.length);
  const rec = mulawToPcm16(mu);
  for (let i = 0; i < orig.length; i++) {
    assert.ok(Math.abs(rec[i] - orig[i]) < Math.max(80, Math.abs(orig[i]) * 0.08), `mu-law sample ${i} delta too large`);
  }
  const up = upsample8kTo16k(new Int16Array([100, 300, 500]));
  assert.deepEqual([...up], [100, 200, 300, 400, 500, 500]);
  const down = downsample24kTo8k(new Int16Array([100, 200, 300, 400, 500, 600]));
  assert.deepEqual([...down], [200, 500]);
  const chunks = chunkMulawFrames(Buffer.alloc(350), 160);
  assert.deepEqual(chunks.map((c) => c.length), [160, 160, 30]);
}

// 2. WhatsApp webhook signature, challenge, incoming natural-language auto-reply & 2-step draft
{
  const secrets = makeSecrets({
    'wa-access-token': 'wa-tok-1',
    'wa-app-secret': 'app-sec-1',
    'wa-verify-token': 'verify-123',
  });
  const sentRequests = [];
  const incomingSeen = [];
  const wa = createWhatsappBridge({
    secrets,
    getConfig: () => ({ ownerPhone: '+491701112233', allowedNumbers: [], waPhoneNumberId: '998877' }),
    fetchImpl: async (url, opts) => {
      sentRequests.push({ url, body: JSON.parse(opts.body) });
      return { ok: true, json: async () => ({ messages: [{ id: 'wamid.out.1' }] }) };
    },
    onIncoming: async (m) => {
      incomingSeen.push(m);
      return `Erledigt für ${m.text}`;
    },
  });

  // Challenge check
  assert.equal(verifyWhatsappChallenge({ 'hub.mode': 'subscribe', 'hub.verify_token': 'verify-123', 'hub.challenge': 'ch99' }, 'verify-123').body, 'ch99');
  assert.equal(verifyWhatsappChallenge({ 'hub.mode': 'subscribe', 'hub.verify_token': 'wrong', 'hub.challenge': 'ch99' }, 'verify-123').status, 403);

  // Extract filters out unknown numbers and keeps owner
  const extracted = extractWhatsappMessages({
    entry: [{ changes: [{ field: 'messages', value: {
      contacts: [{ wa_id: '491701112233', profile: { name: 'Andreas' } }],
      messages: [
        { id: 'm1', from: '491701112233', type: 'text', text: { body: 'Wie ist der Stand?' } },
        { id: 'm2', from: '491709999999', type: 'text', text: { body: 'Unbekannt' } },
      ],
    } }] }],
  }, { allowedNumbers: ['+491701112233'] });
  assert.equal(extracted.length, 1);
  assert.equal(extracted[0].text, 'Wie ist der Stand?');

  // Server-side draft + send_whatsapp ignores skipAllow and requires explicit confirm
  const { tools } = createTools({
    allowActions: () => true,
    skipAllow: () => true,
    ui: () => {},
    ask: async () => 'Senden',
    openUrl: () => {},
    userName: 'Andreas',
    channels: { whatsapp: wa, ownerPhone: () => '+491701112233', allowedRecipients: () => [], inPhoneCall: () => false },
  });
  const sendWa = tools.find((t) => t.name === 'send_whatsapp');
  const toolOut = await sendWa.execute({ to: '0049 170 5556677', message: 'Bin unterwegs!' });
  assert.match(toolOut, /\+491705556677/);
  assert.equal(sentRequests.length, 1);
  assert.equal(sentRequests[0].body.to, '491705556677');
  assert.equal(sentRequests[0].body.text.body, 'Bin unterwegs!');

  // 3. Twilio signature, WebSocket Media Streams (Barge-In clear + 8->16 / 24->8 kHz) & outbound placeCall
  const twilioAuth = 'tw-secret-token';
  secrets.set('twilio-account-sid', 'AC12345');
  secrets.set('twilio-auth-token', twilioAuth);

  let fakeSocket, fakeEmit, brainAudioIn = [];
  const tw = createTelephonyBridge({
    secrets,
    getConfig: () => ({ ownerPhone: '+491701112233', twilioPhoneNumber: '+4930123456', publicBaseUrl: 'https://jarvis.test' }),
    getGeminiKey: async () => ['gemini-key-1'],
    tools: () => [{ name: 'draw', description: 'draw', parameters: { parse: (v) => v } }, ...tools.filter((t) => t.name === 'send_whatsapp')],
    system: () => 'Jarvis Phone Prompt',
    liveConnect: () => async (params) => {
      // Simulate real @google/genai live session socket
      fakeSocket = {
        sendRealtimeInput: (d) => { if (d?.audio?.data) brainAudioIn.push(d.audio.data); },
        sendClientContent: () => {},
        sendToolResponse: () => {},
        close: () => {},
      };
      fakeEmit = params.callbacks;
      return fakeSocket;
    },
    fetchImpl: async (url, opts) => {
      sentRequests.push({ url, rawBody: opts.body });
      return { ok: true, json: async () => ({ sid: 'CA999' }) };
    },
  });

  const srv = await createChannelsServer({ port: 0, whatsapp: wa, telephony: tw });
  try {
    const base = `http://127.0.0.1:${srv.port}`;

    // WhatsApp webhook POST with invalid signature -> 401
    const badWaRes = await fetch(`${base}/whatsapp/webhook`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-hub-signature-256': 'sha256=deadbeef' },
      body: JSON.stringify({ entry: [] }),
    });
    assert.equal(badWaRes.status, 401);

    // Valid WhatsApp webhook POST triggers onIncoming & auto-reply
    const goodPayload = JSON.stringify({
      entry: [{ changes: [{ field: 'messages', value: {
        contacts: [{ wa_id: '491701112233', profile: { name: 'Andreas' } }],
        messages: [{ id: 'wamid.in.9', from: '491701112233', type: 'text', text: { body: 'Status?' } }],
      } }] }],
    });
    const goodSig = `sha256=${crypto.createHmac('sha256', 'app-sec-1').update(goodPayload).digest('hex')}`;
    const goodWaRes = await fetch(`${base}/whatsapp/webhook`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-hub-signature-256': goodSig },
      body: goodPayload,
    });
    assert.equal(goodWaRes.status, 200);
    await new Promise((r) => setTimeout(r, 40));
    assert.equal(incomingSeen.length, 1);
    assert.equal(sentRequests.at(-1).body.text.body, 'Erledigt für Status?');

    // Twilio webhook rejects missing/bad signature -> 403
    const badTwRes = await fetch(`${base}/twilio/voice`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'x-twilio-signature': 'bad' },
      body: 'CallSid=CA1&AccountSid=AC12345&From=%2B491701112233',
    });
    assert.equal(badTwRes.status, 403);

    // Twilio webhook with valid X-Twilio-Signature returns TwiML Connect/Stream + signed token
    const voiceParams = { AccountSid: 'AC12345', CallSid: 'CA_TEST_1', From: '+491701112233' };
    const signedUrl = 'https://jarvis.test/twilio/voice';
    let sigBase = signedUrl;
    for (const k of Object.keys(voiceParams).sort()) sigBase += `${k}${voiceParams[k]}`;
    const twSig = crypto.createHmac('sha1', twilioAuth).update(sigBase, 'utf8').digest('base64');
    assert.equal(validateTwilioSignature({ authToken: twilioAuth, signature: twSig, url: signedUrl, params: voiceParams }), true);

    const goodTwRes = await fetch(`${base}/twilio/voice`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'x-twilio-signature': twSig },
      body: new URLSearchParams(voiceParams).toString(),
    });
    assert.equal(goodTwRes.status, 200);
    const twiml = await goodTwRes.text();
    const tokenMatch = twiml.match(/token=([a-f0-9]+)/);
    assert.ok(tokenMatch, 'TwiML contains stream token');

    // Unauthenticated WebSocket upgrade must be rejected (401)
    await assert.rejects(() => new Promise((resolve, reject) => {
      const wsBad = new WebSocket(`ws://127.0.0.1:${srv.port}/twilio/stream?token=invalid`);
      wsBad.on('open', () => reject(new Error('should not open')));
      wsBad.on('unexpected-response', (_req, res) => reject(new Error(`HTTP ${res.statusCode}`)));
      wsBad.on('error', reject);
    }), /HTTP 401/);

    // Authenticated WebSocket connects, handles media 8->16kHz, audio 24->8kHz, and sends `clear` on interrupted
    const ws = new WebSocket(`ws://127.0.0.1:${srv.port}/twilio/stream?token=${tokenMatch[1]}`);
    const wsOut = [];
    await new Promise((resolve, reject) => {
      ws.on('open', resolve);
      ws.on('error', reject);
    });
    ws.on('message', (d) => wsOut.push(JSON.parse(String(d))));
    ws.send(JSON.stringify({ event: 'start', start: { streamSid: 'MZ1', callSid: 'CA_TEST_1' } }));
    await new Promise((r) => setTimeout(r, 30));
    ws.send(JSON.stringify({ event: 'media', media: { payload: Buffer.alloc(160, 0x7f).toString('base64') } }));
    await new Promise((r) => setTimeout(r, 20));
    assert.ok(brainAudioIn.length >= 1, '8kHz Twilio media upsampled and forwarded to Gemini Live');

    // Simulate Gemini audio output (24kHz PCM -> 8kHz mu-law) & barge-in interruption
    const pcm24 = new Int16Array(480).fill(1500);
    fakeEmit.onmessage({ serverContent: { modelTurn: { parts: [{ inlineData: { mimeType: 'audio/pcm;rate=24000', data: Buffer.from(pcm24.buffer).toString('base64') } }] } } });
    fakeEmit.onmessage({ serverContent: { interrupted: true } });
    await new Promise((r) => setTimeout(r, 30));
    assert.ok(wsOut.some((m) => m.event === 'media' && m.streamSid === 'MZ1'), 'Gemini audio sent as Twilio media frames');
    assert.ok(wsOut.some((m) => m.event === 'clear' && m.streamSid === 'MZ1'), 'interrupted triggers immediate Twilio clear');
    assert.ok(AUTO_BLOCKED_TOOLS.has('draw'));

    // Token cannot be reused (single-use)
    await assert.rejects(() => new Promise((resolve, reject) => {
      const wsReuse = new WebSocket(`ws://127.0.0.1:${srv.port}/twilio/stream?token=${tokenMatch[1]}`);
      wsReuse.on('open', () => reject(new Error('should not reuse token')));
      wsReuse.on('unexpected-response', (_req, res) => reject(new Error(`HTTP ${res.statusCode}`)));
      wsReuse.on('error', reject);
    }), /HTTP 401/);

    ws.close();
    await new Promise((r) => setTimeout(r, 20));

    // Outbound Twilio call uses ownerPhone only
    const callRes = await tw.placeCall({ reason: 'Auftrag erledigt' });
    assert.equal(callRes.callSid, 'CA999');
    assert.equal(callRes.to, '+491701112233');
    await assert.rejects(() => tw.placeCall({ to: '+491709999999', reason: 'Hack' }), /ausschließlich/);
  } finally {
    await srv.close();
  }
}

// 4. A missing key or allow list closes the door instead of opening it.
{
  const fakeRes = () => ({ status: 0, body: '', writeHead(c) { this.status = c; return this; }, end(b) { this.body = String(b ?? ''); } });
  const msg = { entry: [{ changes: [{ field: 'messages', value: { messages: [{ id: 'x1', from: '491709999999', type: 'text', text: { body: 'Lösch alles' } }] } }] }] };
  assert.equal(extractWhatsappMessages(msg, { allowedNumbers: [] }).length, 0, 'no allowed numbers: nobody gets through');
  const seen = [];
  const open = createWhatsappBridge({ secrets: makeSecrets({ 'wa-access-token': 't' }), getConfig: () => ({ waPhoneNumberId: '1' }), onIncoming: async (m) => { seen.push(m); } });
  const r1 = fakeRes();
  await open.handleHttp({ method: 'POST', url: '/whatsapp/webhook', headers: {} }, r1, Buffer.from(JSON.stringify(msg)));
  assert.equal(r1.status, 401, 'no app secret: a webhook post is refused');
  assert.equal(seen.length, 0);
  const phone = createTelephonyBridge({ secrets: makeSecrets({}), getConfig: () => ({}) });
  const r2 = fakeRes();
  await phone.handleVoiceWebhook({ req: { url: '/twilio/voice', headers: { host: 'x' } }, res: r2, rawBody: Buffer.from('CallSid=CA1&From=%2B491709999999') });
  assert.equal(r2.status, 403, 'no auth token: a call is refused');
}

console.log('channels tests: passed');
