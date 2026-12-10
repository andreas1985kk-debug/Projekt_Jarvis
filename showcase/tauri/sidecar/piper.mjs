// Spoken replies through local Piper ONNX TTS on CPU (0 MB VRAM, offline) with distinct profiles for Jarvis & Marvin.
import { spawn } from 'node:child_process';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { plain as stripCues } from './voicestudio.mjs';

export const PIPER_RATE = 22050;
export const PIPER_PROFILES = {
  jarvis: { id: 'jarvis', model: 'de_DE-thorsten-high', lengthScale: 0.94, noiseScale: 0.55, noiseW: 0.7, playScale: 1.03, speaker: null },
  marvin: { id: 'marvin', model: 'de_DE-thorsten_emotional-medium', lengthScale: 0.72, noiseScale: 0.68, noiseW: 0.82, playScale: 0.96, speaker: 5 },
};
const CUE_SPEAKERS = [
  [/\b(?:sigh|sighing|tired|exhausted|sad|weary|sleepy|bored)\b/i, 'sleepy'],
  [/\b(?:groan|groaning|annoyed|frustrated|sarcastic|disgusted)\b/i, 'disgusted'],
  [/\b(?:whisper|whispering|quiet|quietly)\b/i, 'whisper'],
  [/\b(?:amused|chuckling|laughing)\b/i, 'amused'],
  [/\b(?:angry|furious)\b/i, 'angry'],
  [/\b(?:surprised)\b/i, 'surprised'],
  [/\b(?:neutral|calm)\b/i, 'neutral'],
];

export const plain = (text) => stripCues(text);

export function piperDir(env = process.env, platform = process.platform, home = os.homedir()) {
  if (env.JARVIS_PIPER_DIR) return env.JARVIS_PIPER_DIR;
  if (platform === 'win32') return path.join(env.LOCALAPPDATA || path.join(home, 'AppData', 'Local'), 'Jarvis', 'piper');
  if (platform === 'darwin') return path.join(home, 'Library', 'Application Support', 'Jarvis', 'piper');
  return path.join(env.XDG_DATA_HOME || path.join(home, '.local', 'share'), 'jarvis', 'piper');
}

export function cueSpeakerId(text, speakers, fallback = null) {
  if (!speakers || typeof speakers !== 'object') return null;
  const m = String(text ?? '').match(/\[([^\]]+)\]/);
  if (m) {
    for (const [re, name] of CUE_SPEAKERS) {
      if (re.test(m[1]) && Number.isInteger(speakers[name])) return speakers[name];
    }
  }
  return Number.isInteger(fallback) ? fallback : (speakers.neutral ?? 0);
}

const labelFor = (id) => {
  if (id === 'de_DE-thorsten-high') return 'Thorsten High (Deutsch · Klar / Jarvis)';
  if (id === 'de_DE-thorsten_emotional-medium') return 'Thorsten Emotional (Deutsch · Melancholisch / Marvin)';
  return id;
};

/** Inspect local Piper binary & installed ONNX voices. Never throws. */
export function piperStatus({ dir = piperDir(), platform = process.platform } = {}) {
  const bin = path.join(dir, platform === 'win32' ? 'piper.exe' : 'piper');
  if (!existsSync(bin)) return { ok: false, reason: 'missing_binary', message: `Piper fehlt unter ${dir}.`, dir, binary: bin, espeakData: null, voices: [] };
  const vdir = path.join(dir, 'voices');
  let voices = [];
  if (existsSync(vdir)) {
    for (const name of readdirSync(vdir).filter((f) => f.endsWith('.onnx')).sort()) {
      const id = name.slice(0, -5), onnxPath = path.join(vdir, name);
      let rate = PIPER_RATE, speakers = null;
      try {
        const meta = JSON.parse(readFileSync(`${onnxPath}.json`, 'utf8'));
        if (Number(meta?.audio?.sample_rate) > 0) rate = Number(meta.audio.sample_rate);
        if (meta?.speaker_id_map && Object.keys(meta.speaker_id_map).length) speakers = meta.speaker_id_map;
      } catch {}
      voices.push({ id, name: labelFor(id), path: onnxPath, rate, speakers });
    }
  }
  if (!voices.length) return { ok: false, reason: 'no_voices', message: `Keine deutschen Piper-Stimmmodelle in ${vdir}.`, dir, binary: bin, espeakData: null, voices: [] };
  const esp = path.join(dir, 'espeak-ng-data');
  return { ok: true, reason: null, message: null, dir, binary: bin, espeakData: existsSync(esp) ? esp : null, voices };
}

export class PiperVoice {
  constructor({ profile = 'jarvis', voice = null, dir = piperDir(), spawnImpl = spawn, onAudio, onEnd, onError } = {}) {
    Object.assign(this, { profile, voice, dir, spawnImpl, onAudio, onEnd, onError });
    this.state = 'new';
    this.queue = [];
    this.said = 0;
    this.heard = false;
    this.odd = null;
    this.child = null;
    this.selected = null;
    this.prof = PIPER_PROFILES[profile] ?? PIPER_PROFILES.jarvis;
  }

  open() {
    if (this.state !== 'new') return this;
    const st = piperStatus({ dir: this.dir });
    if (!st.ok) return this.fail(st.reason, st.message), this;
    this.selected = (this.voice ? st.voices.find((v) => v.id === this.voice) : null)
      ?? st.voices.find((v) => v.id === this.prof.model)
      ?? st.voices[0];
    const p = this.prof;
    const args = ['--model', this.selected.path, '--length_scale', String(p.lengthScale), '--noise_scale', String(p.noiseScale), '--noise_w', String(p.noiseW), '--sentence_silence', '0.06', '--output_raw', '--json-input', '-q'];
    if (st.espeakData) args.push('--espeak_data', st.espeakData);
    if (this.selected.speakers) args.push('--speaker', String(p.speaker ?? this.selected.speakers.neutral ?? 0));
    try {
      this.child = this.spawnImpl(st.binary, args, { cwd: st.dir, windowsHide: true, stdio: ['pipe', 'pipe', 'pipe'] });
    } catch (e) { return this.fail('spawn', e.message), this; }
    this.state = 'open';
    const playRate = Math.round((this.selected.rate || PIPER_RATE) * (p.playScale || 1));
    let errText = '';
    this.child.stderr?.on('data', (d) => { errText = (errText + d.toString('utf8')).slice(-800); });
    this.child.stdout?.on('data', (d) => {
      if (this.state === 'done') return;
      let buf = this.odd ? Buffer.concat([this.odd, d]) : Buffer.from(d);
      this.odd = buf.length & 1 ? buf.subarray(buf.length - 1) : null;
      if (this.odd) buf = buf.subarray(0, buf.length - 1);
      if (!buf.length) return;
      this.heard = true;
      this.onAudio?.(new Uint8Array(buf.buffer, buf.byteOffset, buf.byteLength), playRate);
    });
    this.child.on('error', (e) => this.fail('error', e.message));
    this.child.on('close', (code) => {
      if (this.state === 'done') return;
      this.state = 'done';
      if (code === 0 || (this.said === 0 && code == null)) this.onEnd?.();
      else this.onError?.(Object.assign(new Error(errText.trim() || `Piper exited (${code})`), { reason: 'error', heard: this.heard }));
    });
    for (const line of this.queue.splice(0)) this.child.stdin?.write(line);
    if (this.endPending) this.finishStdin();
    return this;
  }

  say(sentence) {
    if (this.state === 'done' || this.state === 'ending') return;
    const text = plain(sentence);
    if (!text) return;
    this.said++;
    const speaker = cueSpeakerId(sentence, this.selected?.speakers, this.prof.speaker);
    const line = `${JSON.stringify({ text, ...(speaker != null ? { speaker_id: speaker } : {}) })}\n`;
    if (this.state === 'open' && this.child?.stdin?.writable) this.child.stdin.write(line);
    else this.queue.push(line);
  }

  finishStdin() { try { this.child?.stdin?.end(); } catch {} }

  end() {
    if (this.state === 'done' || this.state === 'ending') return;
    this.endPending = true;
    if (this.state === 'open') { this.state = 'ending'; this.finishStdin(); }
  }

  abort() {
    if (this.state === 'done') return;
    this.state = 'done';
    this.queue.length = 0;
    try { this.child?.kill(); } catch {}
  }

  fail(reason, message) {
    if (this.state === 'done') return;
    this.state = 'done';
    this.onError?.(Object.assign(new Error(message || 'Piper failed'), { reason, heard: this.heard }));
  }
}
