// Pure-JS SIP + RTP voice bridge for Telekom Speedport Smart 4 (local IP-Telefon) & tel.t-online.de -> Gemini Live.
import crypto from 'node:crypto';
import dgram from 'node:dgram';
import { createLive, geminiConnect, LIVE_IN_RATE, LIVE_OUT_RATE } from './live.mjs';
import { createLiveBrain } from './livebrain.mjs';
import { normalizeE164 } from './safety.mjs';

/** Desktop GUI tools must not run blindly from unattended remote phone audio. */
export const AUTO_BLOCKED_TOOLS = new Set([
  'draw', 'act_in_app', 'read_window', 'take_screenshot', 'see_photo',
  'list_windows', 'open_app', 'start_focus', 'stop_focus', 'handoff_antigravity',
]);

// ---------- ITU-T G.711 mu-law (PCMU, PT=0) & A-law (PCMA, PT=8) + resampling ----------
const MULAW_BIAS = 0x84;
const MULAW_CLIP = 32635;

export function encodeMulawSample(sample) {
  let pcm = Math.max(-32768, Math.min(32767, sample | 0));
  let sign = 0;
  if (pcm < 0) { sign = 0x80; pcm = -pcm; }
  if (pcm > MULAW_CLIP) pcm = MULAW_CLIP;
  pcm += MULAW_BIAS;
  let exponent = 7;
  for (let expMask = 0x4000; (pcm & expMask) === 0 && exponent > 0; exponent--, expMask >>= 1) {}
  const mantissa = (pcm >> (exponent + 3)) & 0x0f;
  return (~(sign | (exponent << 4) | mantissa)) & 0xff;
}

export function decodeMulawSample(u) {
  u = (~u) & 0xff;
  const sign = u & 0x80;
  const exponent = (u >> 4) & 0x07;
  const mantissa = u & 0x0f;
  let sample = ((mantissa << 3) + MULAW_BIAS) << exponent;
  sample -= MULAW_BIAS;
  return sign ? -sample : sample;
}

export function encodeAlawSample(sample) {
  let pcm = Math.max(-32768, Math.min(32767, sample | 0));
  let mask = 0xd5;
  if (pcm < 0) { pcm = -pcm - 1; mask = 0x55; }
  if (pcm > 32767) pcm = 32767;
  let seg = 7;
  for (let expMask = 0x4000; (pcm & expMask) === 0 && seg > 0; seg--, expMask >>= 1) {}
  const av = (seg ? ((pcm >> (seg + 3)) & 0x0f) : ((pcm >> 4) & 0x0f)) | (seg << 4);
  return (av ^ mask) & 0xff;
}

export function decodeAlawSample(a) {
  a ^= 0x55;
  const sign = a & 0x80;
  const seg = (a & 0x70) >> 4;
  let val = (a & 0x0f) << 4;
  val += 8;
  if (seg > 0) val += 0x100;
  if (seg > 1) val <<= (seg - 1);
  return sign ? val : -val;
}

export function mulawToPcm16(buf) {
  const out = new Int16Array(buf.length);
  for (let i = 0; i < buf.length; i++) out[i] = decodeMulawSample(buf[i]);
  return out;
}

export function pcm16ToMulaw(int16) {
  const out = Buffer.allocUnsafe(int16.length);
  for (let i = 0; i < int16.length; i++) out[i] = encodeMulawSample(int16[i]);
  return out;
}

export function alawToPcm16(buf) {
  const out = new Int16Array(buf.length);
  for (let i = 0; i < buf.length; i++) out[i] = decodeAlawSample(buf[i]);
  return out;
}

export function pcm16ToAlaw(int16) {
  const out = Buffer.allocUnsafe(int16.length);
  for (let i = 0; i < int16.length; i++) out[i] = encodeAlawSample(int16[i]);
  return out;
}

export function upsample8kTo16k(pcm8) {
  const out = new Int16Array(pcm8.length * 2);
  for (let i = 0; i < pcm8.length; i++) {
    const a = pcm8[i];
    const b = i + 1 < pcm8.length ? pcm8[i + 1] : a;
    out[i * 2] = a;
    out[i * 2 + 1] = (a + b) >> 1;
  }
  return out;
}

export function downsample24kTo8k(pcm24) {
  const len = Math.floor(pcm24.length / 3);
  const out = new Int16Array(len);
  for (let i = 0; i < len; i++) {
    const j = i * 3;
    out[i] = Math.round((pcm24[j] + pcm24[j + 1] + pcm24[j + 2]) / 3);
  }
  return out;
}

// ---------- SIP Digest Auth & Message Parser (RFC 3261) ----------
// SIP digest is MD5 by RFC 3261; SHA-256 (RFC 8760) is used whenever the server offers it.
const digestHash = (alg) => (s) => crypto.createHash(alg === 'SHA-256' ? 'sha256' : 'md5').update(s, 'utf8').digest('hex');

export function parseAuthChallenge(header = '') {
  const out = {};
  const clean = String(header).replace(/^(Digest|Bearer)\s+/i, '');
  for (const m of clean.matchAll(/([a-z0-9_-]+)=("([^"]*)"|([^,\s]+))/gi)) {
    out[m[1].toLowerCase()] = m[3] ?? m[4] ?? '';
  }
  return out;
}

export function buildDigestAuth({ username, password, realm, method, uri, nonce, qop = '', opaque = '', nc = '00000001', cnonce = '', algorithm = '' }) {
  const alg = /^sha-256$/i.test(algorithm) ? 'SHA-256' : 'MD5', hash = digestHash(alg);
  const ha1 = hash(`${username}:${realm}:${password}`);
  const ha2 = hash(`${method}:${uri}`);
  const hasAuthQop = /\bauth\b/i.test(qop);
  const cNonceVal = cnonce || crypto.randomBytes(6).toString('hex');
  const response = hasAuthQop
    ? hash(`${ha1}:${nonce}:${nc}:${cNonceVal}:auth:${ha2}`)
    : hash(`${ha1}:${nonce}:${ha2}`);
  const parts = [
    `Digest username="${username}"`,
    `realm="${realm}"`,
    `nonce="${nonce}"`,
    `uri="${uri}"`,
    `response="${response}"`,
    `algorithm=${alg}`,
  ];
  if (hasAuthQop) parts.push('qop=auth', `nc=${nc}`, `cnonce="${cNonceVal}"`);
  if (opaque) parts.push(`opaque="${opaque}"`);
  return parts.join(', ');
}

export function parseSipMessage(raw) {
  const text = Buffer.isBuffer(raw) ? raw.toString('utf8') : String(raw ?? '');
  const splitIdx = text.indexOf('\r\n\r\n');
  const headText = splitIdx >= 0 ? text.slice(0, splitIdx) : text;
  const body = splitIdx >= 0 ? text.slice(splitIdx + 4) : '';
  const lines = headText.split(/\r?\n/);
  const start = lines[0] ?? '';
  const headers = {};
  for (const line of lines.slice(1)) {
    const colon = line.indexOf(':');
    if (colon < 1) continue;
    const k = line.slice(0, colon).trim().toLowerCase();
    const v = line.slice(colon + 1).trim();
    headers[k] = headers[k] ? `${headers[k]}, ${v}` : v;
  }
  const respMatch = start.match(/^SIP\/2\.0\s+(\d{3})\s*(.*)$/i);
  if (respMatch) return { kind: 'response', status: Number(respMatch[1]), reason: respMatch[2], headers, body };
  const reqMatch = start.match(/^([A-Z]+)\s+(\S+)\s+SIP\/2\.0$/i);
  if (reqMatch) return { kind: 'request', method: reqMatch[1].toUpperCase(), uri: reqMatch[2], headers, body };
  return null;
}

export function parseSdp(sdp = '') {
  let ip = '', port = 0;
  const codecs = [];
  for (const line of String(sdp).split(/\r?\n/)) {
    const c = line.match(/^c=IN IP4 (\S+)/);
    if (c) ip = c[1];
    const m = line.match(/^m=audio (\d+) RTP\/\S+\s+(.+)/);
    if (m) {
      port = Number(m[1]);
      for (const pt of m[2].trim().split(/\s+/)) codecs.push(Number(pt));
    }
  }
  const codec = codecs.includes(8) ? 8 : codecs.includes(0) ? 0 : (codecs[0] ?? 8);
  return { ip, port, codecs, codec };
}

export function buildSdp({ localIp, rtpPort, codec = 8 }) {
  const rtpmap = codec === 0 ? 'a=rtpmap:0 PCMU/8000' : 'a=rtpmap:8 PCMA/8000';
  return [
    'v=0',
    `o=jarvis ${Date.now()} ${Date.now()} IN IP4 ${localIp}`,
    's=Jarvis Live',
    `c=IN IP4 ${localIp}`,
    't=0 0',
    `m=audio ${rtpPort} RTP/AVP ${codec} 8 0`,
    rtpmap,
    'a=rtpmap:8 PCMA/8000',
    'a=rtpmap:0 PCMU/8000',
    'a=ptime:20',
    'a=sendrecv',
    '',
  ].join('\r\n');
}

/** Normalize German national & E.164 phone numbers to compare Speedport caller IDs safely. */
export function samePhone(a, b) {
  const norm = (v) => {
    let s = String(v ?? '').replace(/^sip:/i, '').split('@')[0].replace(/[\s().-]+/g, '');
    if (s.startsWith('00')) s = `+${s.slice(2)}`;
    if (s.startsWith('0') && !s.startsWith('00')) s = `+49${s.slice(1)}`;
    return normalizeE164(s) || s.replace(/\D/g, '');
  };
  const na = norm(a), nb = norm(b);
  return !!na && !!nb && na === nb;
}

export function parseSipUriUser(header = '') {
  const m = String(header).match(/sip:([^@>;\s]+)@/i);
  return m ? m[1] : '';
}

function buildRtpPacket({ pt, seq, ts, ssrc, payload }) {
  const hdr = Buffer.allocUnsafe(12);
  hdr[0] = 0x80; // V=2
  hdr[1] = pt & 0x7f;
  hdr.writeUInt16BE(seq & 0xffff, 2);
  hdr.writeUInt32BE(ts >>> 0, 4);
  hdr.writeUInt32BE(ssrc >>> 0, 8);
  return Buffer.concat([hdr, payload]);
}

function parseRtpPacket(buf) {
  if (!Buffer.isBuffer(buf) || buf.length < 12) return null;
  const v = (buf[0] >> 6) & 3;
  if (v !== 2) return null;
  const cc = buf[0] & 0x0f;
  const hasExt = (buf[0] & 0x10) !== 0;
  let offset = 12 + cc * 4;
  if (hasExt) {
    if (buf.length < offset + 4) return null;
    const extLen = buf.readUInt16BE(offset + 2) * 4;
    offset += 4 + extLen;
  }
  if (offset > buf.length) return null;
  const pt = buf[1] & 0x7f;
  return { pt, seq: buf.readUInt16BE(2), ts: buf.readUInt32BE(4), payload: buf.subarray(offset) };
}

/** Create local SIP/RTP bridge for Speedport Smart 4 IP-Telefon or tel.t-online.de connected to createLiveBrain. */
export function createSipBridge({
  secrets,
  getConfig,
  getGeminiKey,
  tools,
  system,
  speechLang = () => 'de',
  model = () => 'gemini-live-2.5-flash-preview',
  voice = () => 'Charon',
  liveConnect = (key) => geminiConnect(key),
  onLog = () => {},
} = {}) {
  let sipSock = null;
  let rtpSock = null;
  let localIp = '127.0.0.1';
  let sipPort = 0;
  let regTimer = null;
  let registered = false;
  let lastError = '';
  let activeCall = null;
  let lastOutboundAt = 0;
  let cseq = 1;
  const pendingTx = new Map();

  const makeBranch = () => `z9hG4bK${crypto.randomBytes(8).toString('hex')}`;
  const makeTag = () => crypto.randomBytes(6).toString('hex');

  async function detectLocalIp(host, port) {
    const probe = dgram.createSocket('udp4');
    return new Promise((resolve) => {
      probe.once('error', () => { try { probe.close(); } catch {} resolve('127.0.0.1'); });
      probe.connect(port, host, () => {
        const addr = probe.address()?.address || '127.0.0.1';
        try { probe.close(); } catch {}
        resolve(addr);
      });
    });
  }

  async function loadCreds() {
    const cfg = getConfig?.() ?? {};
    const password = String((await secrets?.get?.('sip-password').catch(() => null)) ?? '').trim();
    const server = String(cfg.sipServer ?? '').trim();
    const username = String(cfg.sipUsername ?? '').trim();
    return {
      enabled: !!cfg.sipEnabled,
      server,
      port: Number(cfg.sipPort) || 5060,
      username,
      password,
      ownerPhone: String(cfg.ownerPhone ?? '').trim(),
      allowedNumbers: Array.isArray(cfg.allowedNumbers) ? cfg.allowedNumbers : [],
    };
  }

  function sendSip(raw, host, port) {
    if (!sipSock) return;
    const buf = Buffer.isBuffer(raw) ? raw : Buffer.from(raw, 'utf8');
    sipSock.send(buf, port, host);
  }

  function sipRequest({ method, requestUri, fromUser, toUri, callId, fromTag, toTag = '', host, port, authHeader = '', contentType = '', body = '', expires = null }) {
    const branch = makeBranch();
    const seq = cseq++;
    const lines = [
      `${method} ${requestUri} SIP/2.0`,
      `Via: SIP/2.0/UDP ${localIp}:${sipPort};branch=${branch};rport`,
      `Max-Forwards: 70`,
      `From: <sip:${fromUser}@${host}>;tag=${fromTag}`,
      `To: <${toUri}>${toTag ? `;tag=${toTag}` : ''}`,
      `Call-ID: ${callId}`,
      `CSeq: ${seq} ${method}`,
      `Contact: <sip:${fromUser}@${localIp}:${sipPort}>`,
      'User-Agent: Jarvis/0.8',
    ];
    if (expires != null) lines.push(`Expires: ${expires}`);
    if (authHeader) lines.push(authHeader);
    if (contentType) lines.push(`Content-Type: ${contentType}`);
    const bodyBuf = Buffer.from(body, 'utf8');
    lines.push(`Content-Length: ${bodyBuf.length}`, '', '');
    const msg = Buffer.concat([Buffer.from(lines.join('\r\n'), 'utf8'), bodyBuf]);
    sendSip(msg, host, port);
    return { callId, seq, method };
  }

  function sendSipResponse({ req, status, reason, toTag = '', contactUser = '', body = '', contentType = '' }, rinfo) {
    const toHdr = req.headers.to || '';
    const hasTag = /;tag=/i.test(toHdr);
    const lines = [
      `SIP/2.0 ${status} ${reason}`,
      `Via: ${req.headers.via}`,
      `From: ${req.headers.from}`,
      `To: ${hasTag || !toTag ? toHdr : `${toHdr};tag=${toTag}`}`,
      `Call-ID: ${req.headers['call-id']}`,
      `CSeq: ${req.headers.cseq}`,
    ];
    if (contactUser) lines.push(`Contact: <sip:${contactUser}@${localIp}:${sipPort}>`);
    if (contentType) lines.push(`Content-Type: ${contentType}`);
    const bodyBuf = Buffer.from(body, 'utf8');
    lines.push(`Content-Length: ${bodyBuf.length}`, '', '');
    sendSip(Buffer.concat([Buffer.from(lines.join('\r\n'), 'utf8'), bodyBuf]), rinfo.address, rinfo.port);
  }

  function rpcRequest(params, { timeoutMs = 8000 } = {}) {
    const key = `${params.callId}:${cseq}`;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => { pendingTx.delete(key); reject(new Error(`SIP ${params.method} Timeout`)); }, timeoutMs);
      pendingTx.set(key, (msg) => {
        if (msg.status >= 100 && msg.status < 200) {
          if (msg.status === 180 || msg.status === 183) onLog('sip_ringing', { callId: params.callId });
          return;
        }
        clearTimeout(timer);
        pendingTx.delete(key);
        resolve(msg);
      });
      sipRequest(params);
    });
  }

  async function registerOnce() {
    const creds = await loadCreds();
    if (!creds.enabled || !creds.server || !creds.username) { registered = false; return false; }
    const callId = `reg-${crypto.randomBytes(6).toString('hex')}@${localIp}`;
    const fromTag = makeTag();
    const uri = `sip:${creds.server}:${creds.port}`;
    const reqBase = { method: 'REGISTER', requestUri: uri, fromUser: creds.username, toUri: `sip:${creds.username}@${creds.server}`, callId, fromTag, host: creds.server, port: creds.port, expires: 300 };
    let res = await rpcRequest(reqBase);
    if (res.status === 401 || res.status === 407) {
      const chalHeader = res.headers['www-authenticate'] || res.headers['proxy-authenticate'] || '';
      const headerName = res.status === 407 ? 'Proxy-Authorization' : 'Authorization';
      const ch = parseAuthChallenge(chalHeader);
      const auth = buildDigestAuth({
        username: creds.username,
        password: creds.password,
        realm: ch.realm || creds.server,
        method: 'REGISTER',
        uri,
        nonce: ch.nonce || '',
        qop: ch.qop || '',
        opaque: ch.opaque || '',
        algorithm: ch.algorithm || '',
      });
      res = await rpcRequest({ ...reqBase, authHeader: `${headerName}: ${auth}` });
    }
    if (res.status >= 200 && res.status < 300) {
      registered = true;
      lastError = '';
      onLog('sip_registered', { server: creds.server, user: creds.username });
      return true;
    }
    registered = false;
    lastError = `SIP REGISTER ${res.status} ${res.reason}`;
    onLog('sip_register_err', { status: res.status, reason: res.reason });
    return false;
  }

  async function attachCallSession({ callId, fromTag, toTag, remoteIp, remotePort, codec, creds, peerUri, reason = '' }) {
    const rtp = dgram.createSocket('udp4');
    await new Promise((resolve, reject) => { rtp.once('error', reject); rtp.bind(0, '0.0.0.0', resolve); });
    const rtpPort = rtp.address().port;
    const ssrc = crypto.randomBytes(4).readUInt32BE(0);
    let seq = 0, ts = 0, outChunks = [];
    let brain = null;

    const sendTimer = setInterval(() => {
      if (!activeCall || activeCall.callId !== callId) return;
      if (!outChunks.length || !activeCall.remotePort) return;
      const payload = outChunks.shift();
      const pkt = buildRtpPacket({ pt: activeCall.codec, seq: seq++, ts, ssrc, payload });
      ts = (ts + 160) >>> 0;
      rtp.send(pkt, activeCall.remotePort, activeCall.remoteIp);
    }, 20);
    sendTimer.unref?.();

    const closeCall = (sendBye = false) => {
      if (!activeCall || activeCall.callId !== callId) return;
      const ref = activeCall;
      activeCall = null;
      clearInterval(sendTimer);
      outChunks = [];
      try { brain?.stop?.(); } catch {}
      try { rtp.close(); } catch {}
      if (sendBye && ref.creds?.server) {
        sipRequest({
          method: 'BYE',
          requestUri: ref.peerUri,
          fromUser: ref.creds.username,
          toUri: ref.peerUri,
          callId,
          fromTag: ref.fromTag,
          toTag: ref.toTag,
          host: ref.creds.server,
          port: ref.creds.port,
        });
      }
      onLog('sip_call_end', { callId });
    };

    activeCall = { callId, fromTag, toTag, remoteIp, remotePort, rtpPort, codec, creds, peerUri, close: closeCall };

    rtp.on('message', (pkt) => {
      const parsed = parseRtpPacket(pkt);
      if (!parsed || !brain) return;
      const pcm8 = parsed.pt === 0 ? mulawToPcm16(parsed.payload) : alawToPcm16(parsed.payload);
      const pcm16 = upsample8kTo16k(pcm8);
      brain.pushAudio(Buffer.from(pcm16.buffer, pcm16.byteOffset, pcm16.byteLength));
    });

    const geminiKeys = await getGeminiKey?.();
    const keys = Array.isArray(geminiKeys) ? geminiKeys : (geminiKeys ? [geminiKeys] : []);
    if (!keys.length) { closeCall(true); throw new Error('Kein Gemini-API-Schlüssel für Live-Sprache hinterlegt.'); }

    const safeTools = () => (tools?.() ?? []).filter((t) => !AUTO_BLOCKED_TOOLS.has(t.name));
    brain = createLiveBrain({
      key: keys,
      model: model?.(),
      voice: voice?.(),
      system: () => `${system?.() ?? ''}\n\n[TELEFONANRUF ÜBER ROUTER-SIP — ${LIVE_IN_RATE}/${LIVE_OUT_RATE} Hz]: Sprich natürlich, prägnant und auf Deutsch.`,
      tools: safeTools,
      speechLang,
      connect: liveConnect(keys[0]),
      emit: (e) => {
        if (e.type === 'audio' && e.pcm) {
          const raw24 = Buffer.from(e.pcm, 'base64');
          const pcm24 = new Int16Array(raw24.buffer, raw24.byteOffset, raw24.byteLength >> 1);
          const pcm8 = downsample24kTo8k(pcm24);
          const enc = activeCall?.codec === 0 ? pcm16ToMulaw(pcm8) : pcm16ToAlaw(pcm8);
          for (let i = 0; i < enc.length; i += 160) outChunks.push(enc.subarray(i, i + 160));
        } else if (e.type === 'interrupted') {
          outChunks = []; // immediate barge-in flush
        } else if (e.type === 'error') {
          onLog('sip_live_err', { message: e.message });
          closeCall(true);
        }
      },
    });
    brain.start();
    if (reason) setTimeout(() => { try { brain?.news?.(`Anruf verbunden. Anlass: ${reason}. Begrüße kurz.`); } catch {} }, 350).unref?.();
    return activeCall;
  }

  async function start() {
    await stop();
    const creds = await loadCreds();
    if (!creds.enabled || !creds.server || !creds.username) return false;
    localIp = await detectLocalIp(creds.server, creds.port);
    sipSock = dgram.createSocket('udp4');
    await new Promise((resolve, reject) => { sipSock.once('error', reject); sipSock.bind(0, '0.0.0.0', resolve); });
    sipPort = sipSock.address().port;

    sipSock.on('message', async (raw, rinfo) => {
      const msg = parseSipMessage(raw);
      if (!msg) return;
      if (msg.kind === 'response') {
        const seqNum = String(msg.headers.cseq ?? '').split(/\s+/)[0];
        const key = `${msg.headers['call-id']}:${seqNum}`;
        pendingTx.get(key)?.(msg);
        return;
      }
      const callId = msg.headers['call-id'] || '';
      if (msg.method === 'BYE') {
        sendSipResponse({ req: msg, status: 200, reason: 'OK' }, rinfo);
        if (activeCall?.callId === callId) activeCall.close(false);
        return;
      }
      if (msg.method === 'OPTIONS') {
        sendSipResponse({ req: msg, status: 200, reason: 'OK' }, rinfo);
        return;
      }
      if (msg.method === 'INVITE') {
        const curCreds = await loadCreds();
        const caller = parseSipUriUser(msg.headers.from);
        const allow = [curCreds.ownerPhone, ...curCreds.allowedNumbers].filter(Boolean);
        if (!allow.some((n) => samePhone(caller, n))) {
          sendSipResponse({ req: msg, status: 403, reason: 'Forbidden' }, rinfo);
          onLog('sip_rejected', { caller });
          return;
        }
        if (activeCall) {
          sendSipResponse({ req: msg, status: 486, reason: 'Busy Here' }, rinfo);
          return;
        }
        const remoteSdp = parseSdp(msg.body);
        const toTag = makeTag();
        sendSipResponse({ req: msg, status: 180, reason: 'Ringing', toTag, contactUser: curCreds.username }, rinfo);
        try {
          const call = await attachCallSession({
            callId,
            fromTag: '',
            toTag,
            remoteIp: remoteSdp.ip || rinfo.address,
            remotePort: remoteSdp.port,
            codec: remoteSdp.codec,
            creds: curCreds,
            peerUri: `sip:${caller}@${curCreds.server}`,
          });
          const sdpBody = buildSdp({ localIp, rtpPort: call.rtpPort, codec: remoteSdp.codec });
          sendSipResponse({ req: msg, status: 200, reason: 'OK', toTag, contactUser: curCreds.username, contentType: 'application/sdp', body: sdpBody }, rinfo);
        } catch (err) {
          sendSipResponse({ req: msg, status: 500, reason: 'Server Error' }, rinfo);
          onLog('sip_accept_err', { error: err?.message ?? String(err) });
        }
      }
    });

    await registerOnce().catch(() => false);
    regTimer = setInterval(() => { registerOnce().catch(() => {}); }, 240_000);
    regTimer.unref?.();
    return registered;
  }

  async function placeCall({ to = '', reason = 'Rückruf von Jarvis' } = {}) {
    const creds = await loadCreds();
    if (!creds.enabled || !creds.server || !creds.username) throw new Error('Router-SIP (Speedport) ist nicht konfiguriert oder deaktiviert.');
    const targetRaw = String(to || creds.ownerPhone || '').trim();
    if (!targetRaw || !creds.ownerPhone || !samePhone(targetRaw, creds.ownerPhone)) {
      throw new Error('Ausgehende SIP-Anrufe sind ausschließlich an deine hinterlegte eigene Rufnummer erlaubt.');
    }
    if (activeCall) throw new Error('Es läuft bereits ein aktives Telefonat.');
    if (Date.now() - lastOutboundAt < 15_000) throw new Error('Bitte kurz warten (15s Anruf-Cooldown).');
    if (!sipSock) await start();

    lastOutboundAt = Date.now();
    const dial = targetRaw.replace(/[\s()-]+/g, '');
    const callId = `out-${crypto.randomBytes(6).toString('hex')}@${localIp}`;
    const fromTag = makeTag();
    const peerUri = `sip:${dial}@${creds.server}`;

    const call = await attachCallSession({
      callId, fromTag, toTag: '', remoteIp: creds.server, remotePort: 0, codec: 8, creds, peerUri, reason,
    });
    const offerSdp = buildSdp({ localIp, rtpPort: call.rtpPort, codec: 8 });
    try {
      let res = await rpcRequest({
        method: 'INVITE',
        requestUri: peerUri,
        fromUser: creds.username,
        toUri: peerUri,
        callId,
        fromTag,
        host: creds.server,
        port: creds.port,
        contentType: 'application/sdp',
        body: offerSdp,
      }, { timeoutMs: 30_000 });
      if (res.status === 401 || res.status === 407) {
        const chalHeader = res.headers['www-authenticate'] || res.headers['proxy-authenticate'] || '';
        const headerName = res.status === 407 ? 'Proxy-Authorization' : 'Authorization';
        const ch = parseAuthChallenge(chalHeader);
        const auth = buildDigestAuth({
          username: creds.username,
          password: creds.password,
          realm: ch.realm || creds.server,
          method: 'INVITE',
          uri: peerUri,
          nonce: ch.nonce || '',
          qop: ch.qop || '',
          opaque: ch.opaque || '',
        algorithm: ch.algorithm || '',
        });
        res = await rpcRequest({
          method: 'INVITE',
          requestUri: peerUri,
          fromUser: creds.username,
          toUri: peerUri,
          callId,
          fromTag,
          host: creds.server,
          port: creds.port,
          authHeader: `${headerName}: ${auth}`,
          contentType: 'application/sdp',
          body: offerSdp,
        }, { timeoutMs: 30_000 });
      }
      if (res.status < 200 || res.status >= 300) {
        call.close(false);
        throw new Error(`SIP INVITE fehlgeschlagen (${res.status} ${res.reason}).`);
      }
      const remoteSdp = parseSdp(res.body);
      const toTagMatch = String(res.headers.to ?? '').match(/;tag=([^;\s]+)/i);
      if (activeCall?.callId === callId) {
        activeCall.toTag = toTagMatch ? toTagMatch[1] : '';
        activeCall.remoteIp = remoteSdp.ip || creds.server;
        activeCall.remotePort = remoteSdp.port;
        activeCall.codec = remoteSdp.codec;
      }
      sipRequest({
        method: 'ACK',
        requestUri: peerUri,
        fromUser: creds.username,
        toUri: peerUri,
        callId,
        fromTag,
        toTag: toTagMatch ? toTagMatch[1] : '',
        host: creds.server,
        port: creds.port,
      });
      onLog('sip_call_connected', { to: dial, codec: remoteSdp.codec });
      return { ok: true, to: dial, callId };
    } catch (err) {
      call.close(false);
      throw err;
    }
  }

  async function stop() {
    if (regTimer) { clearInterval(regTimer); regTimer = null; }
    if (activeCall) activeCall.close(true);
    registered = false;
    if (sipSock) { try { sipSock.close(); } catch {} sipSock = null; }
    if (rtpSock) { try { rtpSock.close(); } catch {} rtpSock = null; }
  }

  return {
    start,
    stop,
    placeCall,
    inCall: () => !!activeCall,
    status: async () => {
      const c = await loadCreds();
      return { configured: !!(c.enabled && c.server && c.username && c.password), registered, inCall: !!activeCall, lastError };
    },
  };
}
