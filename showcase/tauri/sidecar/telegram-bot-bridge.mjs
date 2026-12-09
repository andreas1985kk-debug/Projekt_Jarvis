// Zero-friction Telegram Bot bridge (@BotFather token, Long-Polling, voice transcription & Live-Call button).
import crypto from 'node:crypto';

const TG_API = 'https://api.telegram.org';
const GEMINI_REST = 'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent';
const MAX_VOICE_BYTES = 5 * 1024 * 1024;
const newPairCode = () => String(crypto.randomInt(100000, 1000000));

/** Extract 6-digit pairing code from `/pair 123456`. */
export function parseTelegramPairing(text = '') {
  const m = String(text ?? '').trim().match(/^\/pair(?:@[a-z0-9_]+)?\s+(\d{6})$/i);
  return m ? m[1] : null;
}

/** Split long replies cleanly under Telegram's 4096-character limit. */
export function splitTelegramText(text, max = 3900) {
  const s = String(text ?? '').trim(), out = [];
  for (let i = 0; i < s.length;) {
    if (s.length - i <= max) { out.push(s.slice(i)); break; }
    let cut = s.lastIndexOf('\n', i + max);
    if (cut <= i + Math.floor(max / 2)) cut = s.lastIndexOf(' ', i + max);
    if (cut <= i) cut = i + max;
    out.push(s.slice(i, cut).trim());
    for (i = cut; s[i] === ' ' || s[i] === '\n';) i++;
  }
  return out;
}

/** Build Telegram inline keyboard buttons opening the encrypted HTTPS Live-Call page. */
export function buildCallReplyMarkup(callUrl = '') {
  const u = String(callUrl ?? '').trim();
  if (!/^https:\/\//i.test(u)) return undefined;
  return { inline_keyboard: [[{ text: '📞 Live-Gespräch starten', url: u }, { text: '⚡ In Telegram', web_app: { url: u } }]] };
}

/** Create lightweight Telegram Bot bridge (no second SIM, no my.telegram.org, no Python). */
export function createTelegramBotBridge({ secrets, getConfig, saveChatBinding = async () => {}, getCallUrl = async () => '', ensureCallUrl = async () => '', getGeminiKey = async () => null, onIncoming = async () => null, onLog = () => {}, fetchImpl = fetch, pollTimeoutSec = 25 } = {}) {
  let running = false, gen = 0, offset = 0, abortCtl = null, botInfo = null, lastError = '';
  let pairingCode = newPairCode();

  const loadToken = async () => String((await secrets?.get?.('tg-bot-token').catch(() => null)) ?? '').trim();

  async function tgApi(token, method, body = null, { signal } = {}) {
    const res = await fetchImpl(`${TG_API}/bot${encodeURIComponent(token)}/${method}`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      ...(body ? { body: JSON.stringify(body) } : {}), ...(signal ? { signal } : {}),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data?.ok) throw new Error(data?.description || `Telegram Bot API HTTP ${res.status}`);
    return data.result;
  }

  async function sendReply(token, chatId, text, callUrl = '') {
    const parts = splitTelegramText(text), reply_markup = buildCallReplyMarkup(callUrl);
    for (let i = 0; i < parts.length; i++) {
      await tgApi(token, 'sendMessage', { chat_id: chatId, text: parts[i], ...(i === parts.length - 1 && reply_markup ? { reply_markup } : {}) });
    }
  }

  async function transcribeVoice(token, fileId) {
    const meta = await tgApi(token, 'getFile', { file_id: fileId });
    if (meta.file_size && meta.file_size > MAX_VOICE_BYTES) throw new Error('Sprachnachricht ist größer als 5 MB.');
    const fileRes = await fetchImpl(`${TG_API}/file/bot${encodeURIComponent(token)}/${meta.file_path}`);
    if (!fileRes.ok) throw new Error(`Sprachdatei konnte nicht geladen werden (${fileRes.status}).`);
    const audioBuf = Buffer.from(await fileRes.arrayBuffer()), rawKeys = await getGeminiKey?.();
    const key = Array.isArray(rawKeys) ? rawKeys[0] : rawKeys;
    if (!key) throw new Error('Für Telegram-Sprachnachrichten bitte einen Gemini-Key hinterlegen (Text & Live-Anruf klappen direkt).');
    const gRes = await fetchImpl(GEMINI_REST, {
      method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
      body: JSON.stringify({ contents: [{ parts: [{ text: 'Transkribiere diese Sprachnachricht wortgetreu. Gib nur das reine Transkript aus.' }, { inlineData: { mimeType: 'audio/ogg', data: audioBuf.toString('base64') } }] }] }),
    });
    const gJson = await gRes.json().catch(() => ({}));
    if (!gRes.ok) throw new Error(gJson?.error?.message || `Gemini Transkription HTTP ${gRes.status}`);
    const out = gJson?.candidates?.[0]?.content?.parts?.map((p) => p.text || '').join(' ').trim();
    if (!out) throw new Error('Sprachnachricht enthielt keinen verständlichen Text.');
    return out;
  }

  async function processUpdate(u) {
    const msg = u?.message;
    const chatId = msg?.chat?.id != null ? String(msg.chat.id) : '';
    if (!chatId) return;
    const token = await loadToken();
    if (!token) return;
    const cfg = getConfig?.() ?? {};
    const savedId = String(cfg.tgChatId || '').trim();
    const ownerUser = String(cfg.tgOwnerUser || '').trim().replace(/^@/, '').toLowerCase();
    const fromUser = String(msg.from?.username || '').trim();
    const name = msg.from?.first_name || (fromUser ? `@${fromUser}` : chatId);
    const text = String(msg.text ?? '').trim();

    if (!savedId) {
      const codeMatch = parseTelegramPairing(text) === pairingCode;
      const userMatch = !!ownerUser && fromUser.toLowerCase() === ownerUser && /^\/(start|pair)\b/i.test(text);
      if (!codeMatch && !userMatch) { onLog('tg_unpaired_ignored', { chatId }); return; }
      const pairedUser = fromUser ? `@${fromUser}` : name;
      await saveChatBinding({ chatId, username: pairedUser });
      pairingCode = newPairCode();
      const url = await ensureCallUrl().catch(() => getCallUrl().catch(() => ''));
      await sendReply(token, chatId, 'Verbunden mit J.A.R.V.I.S.! Schreib mir hier direkt, sende Sprachnachrichten oder tippe /anruf für dein Live-Gespräch.', url);
      onLog('tg_paired', { chatId, pairedUser });
      return;
    }
    if (savedId !== chatId) { onLog('tg_rejected', { chatId }); return; }

    if (/^\/(?:start|call|anruf)(?:@[a-z0-9_]+)?(?:\s|$)/i.test(text)) {
      const reason = text.replace(/^\/\S+\s*/, '').trim() || 'Live-Gespräch über Telegram';
      try { await placeCall({ reason }); } catch (err) { await sendReply(token, chatId, `Live-Anruf aktuell nicht bereit: ${err.message}`); }
      return;
    }
    const fileId = msg.voice?.file_id || msg.audio?.file_id;
    if (!fileId && !text) return;
    try {
      const input = fileId ? await transcribeVoice(token, fileId) : text;
      const reply = await onIncoming({ chatId, name, text: input, isVoice: !!fileId });
      if (reply) await sendReply(token, chatId, String(reply));
    } catch (err) {
      if (fileId) await sendReply(token, chatId, err.message);
      else throw err;
    }
  }

  async function pollLoop(myGen) {
    try {
      while (running && myGen === gen) {
        const token = await loadToken();
        if (!token || !getConfig?.()?.tgEnabled) break;
        abortCtl = new AbortController();
        try {
          const updates = await tgApi(token, 'getUpdates', { offset, timeout: pollTimeoutSec, allowed_updates: ['message'] }, { signal: abortCtl.signal });
          lastError = '';
          for (const u of updates ?? []) {
            if (typeof u.update_id === 'number') offset = Math.max(offset, u.update_id + 1);
            await processUpdate(u).catch((e) => onLog('tg_update_err', { error: e?.message ?? String(e) }));
          }
        } catch (err) {
          if (!running || myGen !== gen || err?.name === 'AbortError') break;
          lastError = err?.message ?? String(err);
          onLog('tg_poll_err', { error: lastError });
          await new Promise((r) => setTimeout(r, 3000));
        }
      }
    } finally { if (myGen === gen) abortCtl = null; }
  }

  async function start() {
    const cfg = getConfig?.() ?? {}, token = await loadToken();
    await stop();
    if (!cfg.tgEnabled || !token) { lastError = cfg.tgEnabled && !token ? 'Bot-Token fehlt.' : ''; return false; }
    try {
      botInfo = await tgApi(token, 'getMe');
      lastError = '';
      running = true;
      const myGen = ++gen;
      pollLoop(myGen);
      onLog('tg_bot_ready', { username: botInfo?.username || '' });
      return true;
    } catch (err) {
      lastError = err?.message ?? String(err);
      running = false;
      onLog('tg_start_err', { error: lastError });
      return false;
    }
  }

  async function stop() {
    running = false; gen++;
    try { abortCtl?.abort(); } catch {}
    abortCtl = null;
  }

  async function placeCall({ reason = 'Rückruf von Jarvis' } = {}) {
    const cfg = getConfig?.() ?? {}, token = await loadToken();
    if (!cfg.tgEnabled || !token) throw new Error('Telegram-Bot ist nicht konfiguriert oder deaktiviert.');
    const chatId = String(cfg.tgChatId || '').trim();
    if (!chatId) throw new Error(`Telegram noch nicht gekoppelt — bitte "/pair ${pairingCode}" an deinen Bot senden.`);
    const url = await ensureCallUrl();
    if (!/^https:\/\//i.test(url)) throw new Error('Kein öffentlicher HTTPS-Tunnel für den Live-Anruf aktiv (cloudflared fehlt oder offline).');
    await sendReply(token, chatId, `📞 J.A.R.V.I.S. möchte live mit dir sprechen\nAnlass: ${reason}`, url);
    onLog('tg_call_button_sent', { chatId });
    return { ok: true, to: cfg.tgPairedUser || chatId, url };
  }

  return {
    start, stop, placeCall, processUpdate,
    resetPairing: () => { pairingCode = newPairCode(); return pairingCode; },
    status: async () => {
      const cfg = getConfig?.() ?? {}, token = await loadToken();
      return { enabled: !!cfg.tgEnabled, hasToken: !!token, configured: !!(cfg.tgEnabled && token), paired: !!cfg.tgChatId, pairedUser: cfg.tgPairedUser || '', botUsername: botInfo?.username || '', pairingCode, running, lastError };
    },
  };
}
