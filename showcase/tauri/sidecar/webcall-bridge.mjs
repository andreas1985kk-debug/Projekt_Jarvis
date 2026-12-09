// Free mobile Browser-Live-Call bridge (HTTPS/WSS over Cloudflare Tunnel or LAN -> 16/24 kHz Gemini Live).
import crypto from 'node:crypto';
import { WebSocketServer } from 'ws';
import { geminiConnect, LIVE_IN_RATE, LIVE_OUT_RATE } from './live.mjs';
import { createLiveBrain } from './livebrain.mjs';
import { AUTO_BLOCKED_TOOLS } from './safety.mjs';

function safeTokenEqual(a, b) {
  const ba = Buffer.from(String(a ?? ''), 'utf8');
  const bb = Buffer.from(String(b ?? ''), 'utf8');
  return ba.length > 0 && ba.length === bb.length && crypto.timingSafeEqual(ba, bb);
}

function renderCallHtml(token) {
  const tokJson = JSON.stringify(token);
  return `<!doctype html>
<html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no">
<title>Jarvis Live-Anruf</title>
<style>
  :root{color-scheme:dark;--bg:#071015;--card:rgba(15,30,38,.88);--ink:#eaf6f8;--mut:#8aa6b2;--acc:#39d0c4;--red:#ef5350;}
  *{box-sizing:border-box}html,body{margin:0;height:100%;font-family:system-ui,-apple-system,Segoe UI,sans-serif;background:radial-gradient(circle at 50% 25%,#12313b,var(--bg) 70%);color:var(--ink)}
  .wrap{min-height:100%;display:flex;flex-direction:column;align-items:center;justify-content:space-between;padding:24px 18px 34px;max-width:460px;margin:0 auto}
  .top{text-align:center}.top h1{margin:0;font-size:20px;font-weight:600;letter-spacing:.4px}
  .pill{display:inline-block;margin-top:8px;padding:4px 12px;border-radius:999px;font-size:12px;background:rgba(57,208,196,.12);border:1px solid rgba(57,208,196,.35);color:var(--acc)}
  .orb{width:154px;height:154px;border-radius:50%;background:radial-gradient(circle at 35% 30%,#6cf7ea,#147d86 62%,#082d35);box-shadow:0 0 42px rgba(57,208,196,.35);transition:transform .18s ease,box-shadow .18s ease}
  .orb.live{box-shadow:0 0 64px rgba(57,208,196,.72);transform:scale(1.06)}
  .orb.speaking{box-shadow:0 0 80px rgba(108,247,234,.95);transform:scale(1.12)}
  .log{width:100%;min-height:110px;max-height:32vh;overflow:auto;background:var(--card);border:1px solid rgba(255,255,255,.08);border-radius:16px;padding:12px 14px;font-size:14px;line-height:1.45}
  .log p{margin:0 0 8px}.log .u{color:#9ad7ff}.log .j{color:#eefaf9}.log .s{color:var(--mut);font-size:12px}
  .btn{width:100%;padding:16px 20px;border:0;border-radius:16px;font-size:17px;font-weight:600;cursor:pointer;background:var(--acc);color:#042024;box-shadow:0 8px 24px rgba(57,208,196,.25)}
  .btn.stop{background:var(--red);color:#fff;box-shadow:0 8px 24px rgba(239,83,80,.28)}
  .btn:disabled{opacity:.55;cursor:default}
</style></head><body>
<div class="wrap">
  <div class="top"><h1>J.A.R.V.I.S. Live-Anruf</h1><span id="st" class="pill">Bereit (0 € Internet-Anruf)</span></div>
  <div id="orb" class="orb"></div>
  <div id="log" class="log"><p class="s">Tippe unten auf „Anruf starten“, damit Browser-Mikrofon und Audio aktiviert werden.</p></div>
  <button id="go" class="btn" type="button">Anruf starten</button>
</div>
<script>
const TOKEN=${tokJson},st=document.getElementById('st'),orb=document.getElementById('orb'),log=document.getElementById('log'),btn=document.getElementById('go');
let ws=null,ac=null,stream=null,proc=null,playAt=0,activeNodes=[];
function addLine(cls,txt){const p=document.createElement('p');p.className=cls;p.textContent=txt;log.appendChild(p);while(log.children.length>24)log.firstChild.remove();log.scrollTop=log.scrollHeight;}
function setStatus(s,cls=''){st.textContent=s;orb.className='orb'+(cls?' '+cls:'');}
function flushPlayback(){for(const n of activeNodes){try{n.stop()}catch{}}activeNodes=[];playAt=ac?ac.currentTime:0;}
function playPcm24(buf){
  if(!ac)return;
  const i16=new Int16Array(buf),f32=new Float32Array(i16.length);
  for(let i=0;i<i16.length;i++)f32[i]=i16[i]/32768;
  const ab=ac.createBuffer(1,f32.length,24000);ab.copyToChannel(f32,0);
  const src=ac.createBufferSource();src.buffer=ab;src.connect(ac.destination);
  const now=ac.currentTime;if(playAt<now)playAt=now+0.02;
  src.start(playAt);playAt+=ab.duration;activeNodes.push(src);
  src.onended=()=>{activeNodes=activeNodes.filter(x=>x!==src);};
}
function downsampleTo16k(f32,inRate){
  if(inRate===16000){const out=new Int16Array(f32.length);for(let i=0;i<f32.length;i++){const v=Math.max(-1,Math.min(1,f32[i]));out[i]=v<0?v*32768:v*32767;}return out;}
  const ratio=inRate/16000,n=Math.floor(f32.length/ratio),out=new Int16Array(n);
  for(let i=0;i<n;i++){const idx=Math.floor(i*ratio);const v=Math.max(-1,Math.min(1,f32[idx]));out[i]=v<0?v*32768:v*32767;}
  return out;
}
function hangup(){
  flushPlayback();
  if(proc){try{proc.disconnect()}catch{}proc=null;}
  if(stream){for(const t of stream.getTracks())t.stop();stream=null;}
  if(ac){try{ac.close()}catch{}ac=null;}
  if(ws){try{ws.close()}catch{}ws=null;}
  btn.textContent='Anruf starten';btn.className='btn';setStatus('Beendet');
}
async function startCall(){
  btn.disabled=true;
  try{
    ac=new(window.AudioContext||window.webkitAudioContext)();
    if(ac.state==='suspended')await ac.resume();
    stream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true,autoGainControl:true}});
    const proto=location.protocol==='https:'?'wss:':'ws:';
    ws=new WebSocket(proto+'//'+location.host+'/call/stream?token='+encodeURIComponent(TOKEN));
    ws.binaryType='arraybuffer';
    ws.onopen=()=>{
      setStatus('Verbunden — sprich los','live');btn.textContent='Auflegen';btn.className='btn stop';btn.disabled=false;
      const src=ac.createMediaStreamSource(stream),mute=ac.createGain();mute.gain.value=0;
      proc=ac.createScriptProcessor(2048,1,1);
      proc.onaudioprocess=(e)=>{if(ws&&ws.readyState===1){const pcm=downsampleTo16k(e.inputBuffer.getChannelData(0),ac.sampleRate);ws.send(pcm.buffer);}};
      src.connect(proc);proc.connect(mute);mute.connect(ac.destination);
    };
    ws.onmessage=(ev)=>{
      if(typeof ev.data!=='string'){playPcm24(ev.data);return;}
      let m;try{m=JSON.parse(ev.data)}catch{return;}
      if(m.event==='clear')flushPlayback();
      else if(m.event==='state')setStatus(m.state==='speaking'?'Jarvis spricht':m.state==='listening'?'Hört zu':m.state,m.state==='speaking'?'speaking':'live');
      else if(m.event==='caption'&&m.done&&m.text)addLine(m.who==='user'?'u':'j',(m.who==='user'?'Du: ':'Jarvis: ')+m.text);
      else if(m.event==='error')addLine('s','Fehler: '+(m.message||'Verbindung getrennt'));
    };
    ws.onclose=()=>{if(ws)hangup();};
    ws.onerror=()=>{addLine('s','WebSocket-Verbindung fehlgeschlagen.');hangup();};
  }catch(err){addLine('s','Mikrofon/Audio-Fehler: '+(err.message||err));hangup();btn.disabled=false;}
}
btn.addEventListener('click',()=>{if(ws)hangup();else startCall();});
</script></body></html>`;
}

/** Create mobile WebSocket/Browser Live Call bridge connected directly to createLiveBrain. */
export function createWebCallBridge({
  secrets,
  getConfig,
  getGeminiKey,
  tools,
  onTurn,
  system,
  speechLang = () => 'de',
  model = () => 'gemini-live-2.5-flash-preview',
  voice = () => 'Charon',
  liveConnect = (key) => geminiConnect(key),
  onLog = () => {},
} = {}) {
  const wss = new WebSocketServer({ noServer: true });
  let activeWs = null;
  let activeBrain = null;

  async function ensureToken() {
    let tok = String((await secrets?.get?.('webcall-token').catch(() => null)) ?? '').trim();
    if (!tok) {
      tok = crypto.randomBytes(24).toString('hex');
      await secrets?.set?.('webcall-token', tok);
    }
    return tok;
  }

  async function handleHttp(req, res) {
    const u = new URL(req.url || '/', 'http://127.0.0.1');
    const cfg = getConfig?.() ?? {};
    if (!cfg.webCallEnabled && !cfg.tgEnabled) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Browser-Live-Anruf ist deaktiviert.');
      return;
    }
    const token = u.searchParams.get('token') ?? u.searchParams.get('t') ?? '';
    const expected = await ensureToken();
    if (!safeTokenEqual(token, expected)) {
      res.writeHead(401, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Ungültiger oder fehlender Anruf-Token.');
      return;
    }
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
    res.end(renderCallHtml(expected));
  }

  async function handleUpgrade(req, socket, head) {
    const u = new URL(req.url || '/', 'http://127.0.0.1');
    const cfg = getConfig?.() ?? {};
    const expected = String((await secrets?.get?.('webcall-token').catch(() => null)) ?? '').trim();
    const token = u.searchParams.get('token') ?? '';
    if ((!cfg.webCallEnabled && !cfg.tgEnabled) || !expected || !safeTokenEqual(token, expected)) {
      socket.write('HTTP/1.1 401 Unauthorized\r\nConnection: close\r\n\r\n');
      socket.destroy();
      return;
    }
    wss.handleUpgrade(req, socket, head, async (ws) => {
      if (activeWs && activeWs !== ws) {
        try { activeWs.close(1000, 'replaced'); } catch {}
        try { activeBrain?.stop?.(); } catch {}
      }
      activeWs = ws;
      let brain = null;
      const cleanup = () => {
        if (activeWs === ws) { activeWs = null; activeBrain = null; }
        try { brain?.stop?.(); } catch {}
        onLog('webcall_end', {});
      };
      ws.on('close', cleanup);
      ws.on('error', cleanup);

      const sendJson = (obj) => { if (ws.readyState === 1) ws.send(JSON.stringify(obj)); };
      try {
        const geminiKeys = await getGeminiKey?.();
        const keys = Array.isArray(geminiKeys) ? geminiKeys : (geminiKeys ? [geminiKeys] : []);
        if (!keys.length) throw new Error('Kein Gemini-API-Schlüssel konfiguriert.');
        const safeTools = () => (tools?.() ?? []).filter((t) => !AUTO_BLOCKED_TOOLS.has(t.name));
        brain = createLiveBrain({
          key: keys,
          model: model?.(),
          voice: voice?.(),
          onTurn: () => onTurn?.(),
          system: () => `${system?.() ?? ''}\n\n[MOBILER BROWSER-LIVE-ANRUF — ${LIVE_IN_RATE}/${LIVE_OUT_RATE} Hz]: Sprich natürlich, prägnant und auf Deutsch.`,
          tools: safeTools,
          speechLang,
          connect: liveConnect(keys[0]),
          emit: (e) => {
            if (e.type === 'audio' && e.pcm) {
              if (ws.readyState === 1) ws.send(Buffer.from(e.pcm, 'base64'));
            } else if (e.type === 'interrupted') {
              sendJson({ event: 'clear' });
            } else if (e.type === 'state') {
              sendJson({ event: 'state', state: e.state });
            } else if (e.type === 'caption') {
              sendJson({ event: 'caption', who: e.who, text: e.text, done: e.done });
            } else if (e.type === 'error') {
              sendJson({ event: 'error', message: e.message });
              try { ws.close(); } catch {}
            }
          },
        });
        activeBrain = brain;
        brain.start();
        onLog('webcall_start', {});
      } catch (err) {
        sendJson({ event: 'error', message: err?.message ?? String(err) });
        try { ws.close(); } catch {}
        return;
      }

      ws.on('message', (data, isBinary) => {
        if (!brain || !isBinary) return;
        const buf = Buffer.isBuffer(data) ? data : Buffer.from(data);
        if (buf.length) brain.pushAudio(buf);
      });
    });
  }

  return {
    ensureToken,
    handleHttp,
    handleUpgrade,
    inCall: () => !!activeWs,
    status: async () => {
      const tok = String((await secrets?.get?.('webcall-token').catch(() => null)) ?? '').trim();
      return { enabled: !!(getConfig?.()?.webCallEnabled || getConfig?.()?.tgEnabled), hasToken: !!tok, inCall: !!activeWs };
    },
    dispose: () => {
      try { activeBrain?.stop?.(); } catch {}
      try { activeWs?.close?.(); } catch {}
      try { wss.close(); } catch {}
      activeBrain = null;
      activeWs = null;
    },
  };
}
