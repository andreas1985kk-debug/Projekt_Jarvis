// WhatsApp Cloud API, Telegram Bot (@BotFather + Live-Anruf-Button), Browser-Live-Call & Tunnel tests.
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import WebSocket from 'ws';
import { createWhatsappBridge, extractWhatsappMessages, verifyWhatsappChallenge, verifyWhatsappSignature } from '../whatsapp-bridge.mjs';
import {
  buildCallReplyMarkup, createTelegramBotBridge, parseTelegramPairing, splitTelegramText,
} from '../telegram-bot-bridge.mjs';
import { AUTO_BLOCKED_TOOLS } from '../safety.mjs';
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

// 1. Telegram Bot helpers, pairing guard, voice transcription & Live-Call button
{
  assert.equal(parseTelegramPairing('/pair 482913'), '482913');
  assert.equal(parseTelegramPairing('/pair@jarvis_bot 123456'), '123456');
  assert.equal(parseTelegramPairing('hello'), null);
  assert.equal(splitTelegramText('a'.repeat(4500), 2000).length, 3);
  assert.equal(buildCallReplyMarkup('http://127.0.0.1:49800/call'), undefined);
  const markup = buildCallReplyMarkup('https://demo.trycloudflare.com/call?token=abc');
  assert.equal(markup.inline_keyboard[0][0].url, 'https://demo.trycloudflare.com/call?token=abc');
  assert.equal(markup.inline_keyboard[0][1].web_app.url, 'https://demo.trycloudflare.com/call?token=abc');
  assert.ok(AUTO_BLOCKED_TOOLS.has('draw'));

  const cfg = { tgEnabled: true, tgOwnerUser: '', tgChatId: '', tgPairedUser: '' };
  const tgCalls = [];
  const incomingBot = [];
  const tgBot = createTelegramBotBridge({
    secrets: makeSecrets({ 'tg-bot-token': '123456:TEST_TOKEN' }),
    getConfig: () => cfg,
    saveChatBinding: async ({ chatId, username }) => { cfg.tgChatId = chatId; cfg.tgPairedUser = username; },
    getCallUrl: async () => 'https://demo.trycloudflare.com/call?token=abc',
    ensureCallUrl: async () => 'https://demo.trycloudflare.com/call?token=abc',
    getGeminiKey: async () => ['gemini-key-1'],
    onIncoming: async (m) => { incomingBot.push(m); return `Antwort auf: ${m.text}`; },
    fetchImpl: async (url, opts = {}) => {
      if (url.includes('/file/bot')) return { ok: true, arrayBuffer: async () => Buffer.from('OGG_AUDIO_BYTES') };
      if (url.includes('generativelanguage.googleapis.com')) {
        return { ok: true, json: async () => ({ candidates: [{ content: { parts: [{ text: 'Wie spät ist es?' }] } }] }) };
      }
      const method = url.split('/').pop();
      const body = opts.body ? JSON.parse(opts.body) : {};
      tgCalls.push({ method, body });
      if (method === 'getFile') return { ok: true, json: async () => ({ ok: true, result: { file_path: 'voice/file_1.oga', file_size: 1200 } }) };
      return { ok: true, json: async () => ({ ok: true, result: { message_id: 1 } }) };
    },
  });

  const st0 = await tgBot.status();
  assert.equal(st0.paired, false);
  assert.match(st0.pairingCode, /^\d{6}$/);

  // Stranger cannot pair or reach Jarvis
  await tgBot.processUpdate({ message: { chat: { id: 999 }, from: { username: 'stranger' }, text: '/start' } });
  assert.equal(cfg.tgChatId, '');
  assert.equal(incomingBot.length, 0);

  // Owner pairs using the 6-digit pairing code
  await tgBot.processUpdate({ message: { chat: { id: 4242 }, from: { username: 'andreas', first_name: 'Andreas' }, text: `/pair ${st0.pairingCode}` } });
  assert.equal(cfg.tgChatId, '4242');
  assert.equal(cfg.tgPairedUser, '@andreas');
  assert.equal(tgCalls.at(-1).method, 'sendMessage');
  assert.ok(tgCalls.at(-1).body.reply_markup.inline_keyboard[0][0].url.startsWith('https://'));

  // Other chat_id stays blocked after pairing
  await tgBot.processUpdate({ message: { chat: { id: 999 }, from: { username: 'evil' }, text: 'Mach was' } });
  assert.equal(incomingBot.length, 0);

  // Paired user sends text -> onIncoming -> sendMessage
  await tgBot.processUpdate({ message: { chat: { id: 4242 }, from: { username: 'andreas', first_name: 'Andreas' }, text: 'Status?' } });
  assert.equal(incomingBot.at(-1).text, 'Status?');
  assert.equal(tgCalls.at(-1).body.text, 'Antwort auf: Status?');

  // Paired user sends voice note -> transcribed via Gemini -> onIncoming(isVoice: true)
  await tgBot.processUpdate({ message: { chat: { id: 4242 }, from: { username: 'andreas', first_name: 'Andreas' }, voice: { file_id: 'vf-1' } } });
  assert.equal(incomingBot.at(-1).isVoice, true);
  assert.equal(incomingBot.at(-1).text, 'Wie spät ist es?');

  // Paired user triggers /anruf -> receives inline Live-Call button
  await tgBot.processUpdate({ message: { chat: { id: 4242 }, from: { username: 'andreas' }, text: '/anruf Meeting' } });
  assert.match(tgCalls.at(-1).body.text, /möchte live mit dir sprechen/);
  assert.ok(tgCalls.at(-1).body.reply_markup.inline_keyboard[0][0].url.includes('/call?token='));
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
    channels: { whatsapp: wa, telegram: {}, tgChatId: () => '4242', tgHasToken: () => true, tgPairedUser: () => '@alex', ownerPhone: () => '+491701112233', allowedRecipients: () => [], inPhoneCall: () => false },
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
