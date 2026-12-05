// WhatsApp Cloud API, Speedport SIP (PCMA/PCMU + Digest), Browser-Live-Call & Tunnel tests.
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import WebSocket from 'ws';
import { createWhatsappBridge, extractWhatsappMessages, verifyWhatsappChallenge, verifyWhatsappSignature } from '../whatsapp-bridge.mjs';
import {
  alawToPcm16, AUTO_BLOCKED_TOOLS, buildDigestAuth, buildSdp, createSipBridge,
  downsample24kTo8k, mulawToPcm16, parseAuthChallenge, parseSdp, parseSipMessage,
  pcm16ToAlaw, pcm16ToMulaw, samePhone, upsample8kTo16k,
} from '../sip-bridge.mjs';
import { createWebCallBridge } from '../webcall-bridge.mjs';
import { createChannelsServer } from '../channels-server.mjs';
import { findCloudflared } from '../tunnel.mjs';
import { createTools } from '../tools.mjs';

function makeSecrets(map = {}) {
  return {
    async get(k) { return map[k] ?? null; },
    async set(k, v) { map[k] = v; },
    async delete(k) { delete map[k]; },
  };
}

// 1. G.711 A-law (PCMA, Telekom/Speedport) & mu-law (PCMU) codecs + SIP helpers
{
  const orig = new Int16Array([0, 400, -400, 3200, -3200, 12000, -12000]);
  for (const [enc, dec, label] of [[pcm16ToAlaw, alawToPcm16, 'A-law'], [pcm16ToMulaw, mulawToPcm16, 'mu-law']]) {
    const encoded = enc(orig);
    assert.equal(encoded.length, orig.length);
    const decoded = dec(encoded);
    for (let i = 0; i < orig.length; i++) {
      assert.ok(Math.abs(decoded[i] - orig[i]) < Math.max(120, Math.abs(orig[i]) * 0.08), `${label} sample ${i} delta too large`);
    }
  }
  assert.deepEqual([...upsample8kTo16k(new Int16Array([100, 300, 500]))], [100, 200, 300, 400, 500, 500]);
  assert.deepEqual([...downsample24kTo8k(new Int16Array([100, 200, 300, 400, 500, 600]))], [200, 500]);

  assert.equal(samePhone('0170 1234567', '+491701234567'), true);
  assert.equal(samePhone('sip:01701234567@192.168.2.1', '+491701234567'), true);
  assert.equal(samePhone('+491709999999', '+491701234567'), false);

  const ch = parseAuthChallenge('Digest realm="speedport.ip", nonce="abc123", qop="auth"');
  assert.equal(ch.realm, 'speedport.ip');
  assert.equal(ch.nonce, 'abc123');
  const authHdr = buildDigestAuth({ username: '620', password: 'secret', realm: ch.realm, method: 'REGISTER', uri: 'sip:192.168.2.1:5060', nonce: ch.nonce, qop: ch.qop, cnonce: '00112233' });
  assert.match(authHdr, /^Digest username="620", realm="speedport\.ip"/);
  assert.match(authHdr, /algorithm=MD5/, 'MD5 when the server names nothing (RFC 3261)');
  { // SHA-256 when offered (RFC 8760): response = H(H(user:realm:pw):nonce:nc:cnonce:auth:H(method:uri))
    const sha = (s) => crypto.createHash('sha256').update(s).digest('hex');
    const hdr = buildDigestAuth({ username: '620', password: 'secret', realm: 'r', method: 'REGISTER', uri: 'sip:x', nonce: 'n', qop: 'auth', cnonce: 'c', algorithm: 'SHA-256' });
    assert.match(hdr, /algorithm=SHA-256/);
    assert.ok(hdr.includes(`response="${sha(`${sha('620:r:secret')}:n:00000001:c:auth:${sha('REGISTER:sip:x')}`)}"`), 'SHA-256 digest response');
  }

  const parsedSip = parseSipMessage('SIP/2.0 200 OK\r\nCall-ID: c1\r\nCSeq: 1 REGISTER\r\n\r\n');
  assert.equal(parsedSip.status, 200);
  const sdp = parseSdp(buildSdp({ localIp: '192.168.2.50', rtpPort: 40000, codec: 8 }));
  assert.equal(sdp.ip, '192.168.2.50');
  assert.equal(sdp.port, 40000);
  assert.equal(sdp.codec, 8);
  assert.ok(AUTO_BLOCKED_TOOLS.has('draw'));

  // SIP bridge refuses calls outside ownerPhone without dialing
  const sip = createSipBridge({ secrets: makeSecrets({ 'sip-password': 'pw' }), getConfig: () => ({ sipEnabled: true, sipServer: '192.168.2.1', sipUsername: '620', ownerPhone: '+491701112233' }) });
  await assert.rejects(() => sip.placeCall({ to: '+491709999999', reason: 'Hack' }), /ausschließlich/);
  assert.equal(findCloudflared({ env: { LOCALAPPDATA: 'C:\\nope' }, exists: () => false }), null);
}

// 2. WhatsApp webhook + Browser-Live-Call HTTP & WebSocket PCM stream + barge-in clear
{
  const secrets = makeSecrets({
    'wa-access-token': 'wa-tok-1',
    'wa-app-secret': 'app-sec-1',
    'wa-verify-token': 'verify-123',
    'webcall-token': 'webtok-secret-1234',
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

  assert.equal(verifyWhatsappChallenge({ 'hub.mode': 'subscribe', 'hub.verify_token': 'verify-123', 'hub.challenge': 'ch99' }, 'verify-123').body, 'ch99');
  const extracted = extractWhatsappMessages({
    entry: [{ changes: [{ field: 'messages', value: {
      contacts: [{ wa_id: '491701112233', profile: { name: 'Alex' } }],
      messages: [
        { id: 'm1', from: '491701112233', type: 'text', text: { body: 'Wie ist der Stand?' } },
        { id: 'm2', from: '491709999999', type: 'text', text: { body: 'Unbekannt' } },
      ],
    } }] }],
  }, { allowedNumbers: ['+491701112233'] });
  assert.equal(extracted.length, 1);

  const { tools } = createTools({
    allowActions: () => true,
    skipAllow: () => true,
    ui: () => {},
    ask: async () => 'Senden',
    openUrl: () => {},
    userName: 'Alex',
    channels: { whatsapp: wa, sip: {}, ownerPhone: () => '+491701112233', allowedRecipients: () => [], inPhoneCall: () => false },
  });
  const sendWa = tools.find((t) => t.name === 'send_whatsapp');
  await sendWa.execute({ to: '0049 170 5556677', message: 'Bin unterwegs!' });
  assert.equal(sentRequests.length, 1);

  let fakeEmit, brainAudioIn = [];
  const wc = createWebCallBridge({
    secrets,
    getConfig: () => ({ webCallEnabled: true }),
    getGeminiKey: async () => ['gemini-key-1'],
    tools: () => tools,
    system: () => 'Jarvis WebCall Prompt',
    liveConnect: () => async (params) => {
      fakeEmit = params.callbacks;
      return {
        sendRealtimeInput: (d) => { if (d?.audio?.data) brainAudioIn.push(d.audio.data); },
        sendClientContent: () => {},
        sendToolResponse: () => {},
        close: () => {},
      };
    },
  });

  const srv = await createChannelsServer({ port: 0, whatsapp: wa, webcall: wc });
  try {
    const base = `http://127.0.0.1:${srv.port}`;

    // WhatsApp valid/invalid sig check
    const goodPayload = JSON.stringify({
      entry: [{ changes: [{ field: 'messages', value: {
        contacts: [{ wa_id: '491701112233', profile: { name: 'Alex' } }],
        messages: [{ id: 'wamid.in.9', from: '491701112233', type: 'text', text: { body: 'Status?' } }],
      } }] }],
    });
    const goodSig = `sha256=${crypto.createHmac('sha256', 'app-sec-1').update(goodPayload).digest('hex')}`;
    assert.equal((await fetch(`${base}/whatsapp/webhook`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-hub-signature-256': goodSig }, body: goodPayload })).status, 200);
    await new Promise((r) => setTimeout(r, 30));
    assert.equal(incomingSeen.length, 1);

    // Browser-Live-Call page auth check
    assert.equal((await fetch(`${base}/call?token=wrong`)).status, 401);
    const callPage = await fetch(`${base}/call?token=webtok-secret-1234`);
    assert.equal(callPage.status, 200);
    assert.match(await callPage.text(), /Anruf starten/);

    // WebSocket unauthorized rejected
    await assert.rejects(() => new Promise((resolve, reject) => {
      const wsBad = new WebSocket(`ws://127.0.0.1:${srv.port}/call/stream?token=invalid`);
      wsBad.on('open', () => reject(new Error('should not open')));
      wsBad.on('unexpected-response', (_req, res) => reject(new Error(`HTTP ${res.statusCode}`)));
      wsBad.on('error', reject);
    }), /HTTP 401/);

    // Authorized WebSocket streams 16 kHz PCM to LiveBrain & receives 24 kHz audio + barge-in clear
    const ws = new WebSocket(`ws://127.0.0.1:${srv.port}/call/stream?token=webtok-secret-1234`);
    const wsJson = [], wsBin = [];
    await new Promise((resolve, reject) => { ws.on('open', resolve); ws.on('error', reject); });
    ws.on('message', (data, isBin) => {
      if (isBin) wsBin.push(Buffer.from(data));
      else wsJson.push(JSON.parse(String(data)));
    });
    await new Promise((r) => setTimeout(r, 25));
    ws.send(Buffer.alloc(640, 1));
    await new Promise((r) => setTimeout(r, 25));
    assert.ok(brainAudioIn.length >= 1, '16kHz mic PCM reaches Gemini Live');

    const pcm24 = new Int16Array(480).fill(1200);
    fakeEmit.onmessage({ serverContent: { modelTurn: { parts: [{ inlineData: { mimeType: 'audio/pcm;rate=24000', data: Buffer.from(pcm24.buffer).toString('base64') } }] } } });
    fakeEmit.onmessage({ serverContent: { interrupted: true } });
    await new Promise((r) => setTimeout(r, 25));
    assert.ok(wsBin.length >= 1, '24kHz audio binary chunk sent to browser');
    assert.ok(wsJson.some((m) => m.event === 'clear'), 'interrupted triggers immediate browser playback clear');
    ws.close();
  } finally {
    await srv.close();
  }
}

console.log('channels tests: passed');
