// WhatsApp Cloud API bridge: webhook verification, incoming natural-language messages, and 2-step drafted sends.
import crypto from 'node:crypto';
import { checkWhatsappSend, normalizeE164, SAFE } from './safety.mjs';

const DRAFT_TTL_MS = 5 * 60_000;
const GRAPH_VERSION = 'v22.0';

function safeStrEqual(a, b) {
  const ba = Buffer.from(String(a ?? ''), 'utf8');
  const bb = Buffer.from(String(b ?? ''), 'utf8');
  return ba.length > 0 && ba.length === bb.length && crypto.timingSafeEqual(ba, bb);
}

/** Verify Meta Cloud API `X-Hub-Signature-256: sha256=<hex>` header against raw request bytes. */
export function verifyWhatsappSignature({ appSecret, rawBody, signatureHeader }) {
  const secret = String(appSecret ?? '').trim();
  if (!secret) return true;
  const sig = String(signatureHeader ?? '').trim();
  if (!sig.startsWith('sha256=')) return false;
  const expected = `sha256=${crypto.createHmac('sha256', secret).update(rawBody ?? '').digest('hex')}`;
  return safeStrEqual(sig.toLowerCase(), expected.toLowerCase());
}

/** Validate Meta webhook verification challenge (`GET /whatsapp/webhook`). */
export function verifyWhatsappChallenge(query = {}, verifyToken = '') {
  const expected = String(verifyToken ?? '').trim();
  const mode = String(query['hub.mode'] ?? '');
  const token = String(query['hub.verify_token'] ?? '');
  const challenge = String(query['hub.challenge'] ?? '');
  if (!expected || mode !== 'subscribe' || !safeStrEqual(token, expected)) return { ok: false, status: 403, body: 'Forbidden' };
  return { ok: true, status: 200, body: challenge };
}

/** Extract authorized natural-language text & audio messages from a Meta Cloud API webhook payload. */
export function extractWhatsappMessages(payload, { allowedNumbers = [] } = {}) {
  const allow = new Set((Array.isArray(allowedNumbers) ? allowedNumbers : []).map(normalizeE164).filter(Boolean));
  const out = [];
  for (const entry of payload?.entry ?? []) {
    for (const ch of entry?.changes ?? []) {
      const val = ch?.value;
      if (!val || ch?.field !== 'messages') continue;
      const contacts = new Map((val.contacts ?? []).map((c) => [c?.wa_id, c?.profile?.name || '']));
      for (const m of val.messages ?? []) {
        const from = normalizeE164(`+${String(m?.from ?? '').replace(/^\+/, '')}`);
        if (!from || !allow.has(from)) continue; // no allowed numbers: nobody gets through, not everybody
        const text = m?.type === 'text' ? String(m?.text?.body ?? '').trim() : '';
        const audioId = m?.type === 'audio' ? String(m?.audio?.id ?? '').trim() : '';
        if (!text && !audioId) continue;
        out.push({ id: String(m.id ?? ''), from, name: contacts.get(m.from) || from, kind: audioId ? 'audio' : 'text', text, audioId });
      }
    }
  }
  return out;
}

/** Create a stateful WhatsApp Cloud API bridge integrated with `secrets.mjs` and Jarvis's agent loop. */
export function createWhatsappBridge({ secrets, getConfig, fetchImpl = fetch, onIncoming = async () => null, log = () => {} } = {}) {
  const drafts = new Map();
  const seenMsgIds = new Set();

  const pruneDrafts = () => {
    const now = Date.now();
    for (const [id, d] of drafts) if (d.expiresAt <= now) drafts.delete(id);
  };

  async function loadCreds() {
    const cfg = getConfig?.() ?? {};
    const token = await secrets?.get?.('wa-access-token').catch(() => null);
    const appSecret = await secrets?.get?.('wa-app-secret').catch(() => null);
    const verifyToken = await secrets?.get?.('wa-verify-token').catch(() => null);
    return {
      phoneNumberId: String(cfg.waPhoneNumberId ?? '').trim(),
      ownerPhone: normalizeE164(cfg.ownerPhone),
      allowedNumbers: [cfg.ownerPhone, ...(cfg.allowedNumbers ?? [])].map(normalizeE164).filter(Boolean),
      token: String(token ?? '').trim(),
      appSecret: String(appSecret ?? '').trim(),
      verifyToken: String(verifyToken ?? '').trim(),
    };
  }

  /** Create a server-side draft bound to normalized number and exact SHA-256 text hash. */
  function createDraft({ to, text, recipientName = '' } = {}) {
    pruneDrafts();
    const norm = normalizeE164(to);
    const clean = String(text ?? '').trim();
    if (!norm) throw new Error('Ungültige WhatsApp-Nummer (E.164 wie +49... erforderlich).');
    if (!clean) throw new Error('Leere WhatsApp-Nachricht kann nicht entworfen werden.');
    const id = `wa_${crypto.randomBytes(6).toString('hex')}`;
    const textHash = crypto.createHash('sha256').update(clean, 'utf8').digest('hex');
    const draft = { id, to: norm, recipientName: String(recipientName || norm), text: clean, textHash, expiresAt: Date.now() + DRAFT_TTL_MS };
    drafts.set(id, draft);
    return draft;
  }

  async function sendText({ to, text } = {}) {
    const creds = await loadCreds();
    if (!creds.token || !creds.phoneNumberId) throw new Error('WhatsApp Cloud API ist nicht vollständig konfiguriert (Token oder Phone-Number-ID fehlt).');
    const norm = normalizeE164(to);
    const body = String(text ?? '').trim();
    if (!norm || !body) throw new Error('Zielnummer oder Nachrichtentext fehlt.');
    const res = await fetchImpl(`https://graph.facebook.com/${GRAPH_VERSION}/${encodeURIComponent(creds.phoneNumberId)}/messages`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${creds.token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ messaging_product: 'whatsapp', to: norm.slice(1), type: 'text', text: { body: body.slice(0, 4000) } }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data?.error?.message || `WhatsApp API HTTP ${res.status}`);
    log('whatsapp_sent', { to: norm, chars: body.length, messageId: data?.messages?.[0]?.id ?? null });
    return { ok: true, to: norm, messageId: data?.messages?.[0]?.id ?? null };
  }

  async function sendDraft(draftId) {
    pruneDrafts();
    const d = drafts.get(draftId);
    if (!d) throw new Error('WhatsApp-Entwurf abgelaufen oder nicht gefunden.');
    const actualHash = crypto.createHash('sha256').update(d.text, 'utf8').digest('hex');
    if (actualHash !== d.textHash) throw new Error('Entwurfs-Integrität verletzt.');
    drafts.delete(draftId);
    return sendText({ to: d.to, text: d.text });
  }

  async function notifyOwner(text) {
    const cfg = getConfig?.() ?? {};
    const owner = normalizeE164(cfg.ownerPhone);
    if (!owner) throw new Error('Keine ownerPhone-Nummer konfiguriert.');
    return sendText({ to: owner, text });
  }

  async function handleHttp(req, res, rawBody = Buffer.alloc(0)) {
    const u = new URL(req.url || '/', 'http://127.0.0.1');
    const creds = await loadCreds();
    if (req.method === 'GET') {
      const q = Object.fromEntries(u.searchParams.entries());
      const out = verifyWhatsappChallenge(q, creds.verifyToken);
      res.writeHead(out.status, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end(out.body);
      return;
    }
    if (req.method !== 'POST') {
      res.writeHead(405, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ok: false, error: 'Method Not Allowed' }));
      return;
    }
    const sig = req.headers['x-hub-signature-256'];
    // Without the app secret nothing can prove a message came from Meta, so none is taken.
    if (!creds.appSecret || !verifyWhatsappSignature({ appSecret: creds.appSecret, rawBody, signatureHeader: sig })) {
      res.writeHead(401, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ok: false, error: creds.appSecret ? 'Invalid WhatsApp signature' : 'WhatsApp app secret missing' }));
      return;
    }
    let payload;
    try { payload = JSON.parse(rawBody.toString('utf8') || '{}'); } catch {
      res.writeHead(400, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ok: false, error: 'Invalid JSON' }));
      return;
    }
    const msgs = extractWhatsappMessages(payload, { allowedNumbers: creds.allowedNumbers });
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ ok: true, accepted: msgs.length }));

    for (const m of msgs) {
      if (m.id && seenMsgIds.has(m.id)) continue;
      if (m.id) { seenMsgIds.add(m.id); if (seenMsgIds.size > 500) seenMsgIds.clear(); }
      Promise.resolve().then(async () => {
        const promptText = m.kind === 'audio'
          ? `WhatsApp-Sprachnachricht von ${m.name} (${m.from}) eingegangen (Audio-ID ${m.audioId}). Kurze Rückmeldung senden.`
          : m.text;
        const reply = await onIncoming({ ...m, text: promptText });
        const replyText = String(reply ?? '').trim();
        if (replyText) await sendText({ to: m.from, text: replyText }).catch((e) => log('whatsapp_reply_err', { error: e.message }));
      }).catch((e) => log('whatsapp_in_err', { error: e.message }));
    }
  }

  return {
    createDraft,
    sendDraft,
    sendText,
    notifyOwner,
    handleHttp,
    checkSend: (args) => checkWhatsappSend(args),
    status: async () => {
      const c = await loadCreds();
      return { configured: Boolean(c.token && c.phoneNumberId), ownerPhone: c.ownerPhone, hasAppSecret: Boolean(c.appSecret), hasVerifyToken: Boolean(c.verifyToken) };
    },
    isReady: async () => {
      const c = await loadCreds();
      return Boolean(c.token && c.phoneNumberId);
    },
    SAFE,
  };
}
