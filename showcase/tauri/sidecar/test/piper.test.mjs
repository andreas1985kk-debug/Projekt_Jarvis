// Tests for local CPU Piper ONNX TTS provider (`piper.mjs`), character profiles (Jarvis vs Marvin) & speaker integration.
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { PassThrough } from 'node:stream';
import { PIPER_PROFILES, PIPER_RATE, PiperVoice, cueSpeakerId, piperDir, piperStatus, plain } from '../piper.mjs';
import { createSpeaker } from '../speaker.mjs';

// 1. Directory resolution, plain cue stripping & cue->speaker mapping
{
  assert.match(piperDir({ LOCALAPPDATA: 'C:\\Users\\k\\AppData\\Local' }, 'win32', 'C:\\Users\\k'), /Jarvis[\\/]piper$/);
  assert.equal(piperDir({ JARVIS_PIPER_DIR: 'D:\\custom\\piper' }), 'D:\\custom\\piper');
  assert.equal(plain('[sighing] Hallo [tired] Welt.'), 'Hallo Welt.');
  const map = { amused: 0, angry: 1, disgusted: 2, neutral: 4, sleepy: 5, surprised: 6, whisper: 7 };
  assert.equal(cueSpeakerId('[sighing] Ach je.', map, 5), 5);
  assert.equal(cueSpeakerId('[groaning] Schon wieder.', map, 5), 2);
  assert.equal(cueSpeakerId('[whispering] Ganz leise.', map, 5), 7);
  assert.equal(cueSpeakerId('Normaler Satz.', map, 5), 5);
}

// 2. Status detection + PiperVoice spawning, odd-byte PCM carry & Jarvis/Marvin pitch rates
{
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'jarvis-piper-test-'));
  try {
    assert.equal(piperStatus({ dir: tmp }).reason, 'missing_binary');
    const bin = path.join(tmp, process.platform === 'win32' ? 'piper.exe' : 'piper');
    fs.writeFileSync(bin, 'stub');
    assert.equal(piperStatus({ dir: tmp }).reason, 'no_voices');
    const vdir = path.join(tmp, 'voices');
    fs.mkdirSync(vdir, { recursive: true });
    fs.writeFileSync(path.join(vdir, 'de_DE-thorsten-high.onnx'), 'm1');
    fs.writeFileSync(path.join(vdir, 'de_DE-thorsten-high.onnx.json'), JSON.stringify({ audio: { sample_rate: 22050 } }));
    fs.writeFileSync(path.join(vdir, 'de_DE-thorsten_emotional-medium.onnx'), 'm2');
    fs.writeFileSync(path.join(vdir, 'de_DE-thorsten_emotional-medium.onnx.json'), JSON.stringify({
      audio: { sample_rate: 22050 },
      speaker_id_map: { amused: 0, disgusted: 2, neutral: 4, sleepy: 5, whisper: 7 },
    }));
    const st = piperStatus({ dir: tmp });
    assert.equal(st.ok, true);
    assert.equal(st.voices.length, 2);

    const spawns = [];
    const fakeSpawn = (cmd, args) => {
      const child = new EventEmitter();
      child.stdin = new PassThrough();
      child.stdout = new PassThrough();
      child.stderr = new PassThrough();
      child.killed = false;
      child.kill = () => { child.killed = true; child.emit('close', 0); };
      const written = [];
      child.stdin.on('data', (d) => written.push(d.toString('utf8')));
      child.stdin.on('finish', () => {
        child.stdout.write(Buffer.from([1, 0, 2])); // odd chunk
        child.stdout.end(Buffer.from([0, 3, 0])); // completes pair + next sample
        queueMicrotask(() => child.emit('close', 0));
      });
      spawns.push({ cmd, args, written, child });
      return child;
    };

    const marvinChunks = [];
    let marvinDone = false;
    await new Promise((resolve, reject) => {
      const v = new PiperVoice({
        profile: 'marvin', dir: tmp, spawnImpl: fakeSpawn,
        onAudio: (pcm, rate) => marvinChunks.push({ pcm: Buffer.from(pcm), rate }),
        onEnd: () => { marvinDone = true; resolve(); },
        onError: reject,
      }).open();
      v.say('[groaning] Welcher Unsinn.');
      v.end();
    });
    assert.equal(marvinDone, true);
    assert.match(spawns[0].args.join(' '), /de_DE-thorsten_emotional-medium\.onnx/);
    assert.equal(marvinChunks.reduce((n, c) => n + c.pcm.length, 0), 6);
    assert.equal(marvinChunks[0].rate, Math.round(PIPER_RATE * PIPER_PROFILES.marvin.playScale));
    assert.deepEqual(JSON.parse(spawns[0].written.join('').trim()), { text: 'Welcher Unsinn.', speaker_id: 2 });

    const jarvisRates = [];
    await new Promise((resolve, reject) => {
      const v = new PiperVoice({
        profile: 'jarvis', dir: tmp, spawnImpl: fakeSpawn,
        onAudio: (_pcm, rate) => jarvisRates.push(rate),
        onEnd: resolve,
        onError: reject,
      }).open();
      v.say('Sehr wohl.');
      v.end();
    });
    assert.match(spawns[1].args.join(' '), /de_DE-thorsten-high\.onnx/);
    assert.equal(jarvisRates[0], Math.round(PIPER_RATE * PIPER_PROFILES.jarvis.playScale));

    // Speaker integration: no key, no VoiceStudio keep-warm pings, uncapped localOpts
    const emitted = [];
    let pings = 0;
    const sp = createSpeaker({
      emit: (m) => emitted.push(m),
      beatPhrases: [],
      bundled: () => null,
      piperCheck: () => st,
      PiperVoiceImpl: class extends PiperVoice { constructor(o) { super({ ...o, dir: tmp, spawnImpl: fakeSpawn }); } },
      LocalVoiceImpl: class { open() { pings++; return this; } say() {} end() {} abort() {} },
    });
    sp.setProvider('piper');
    sp.setLocalProfile('marvin');
    await new Promise((r) => setTimeout(r, 10));
    assert.equal(sp.provider, 'piper');
    assert.equal(sp.on, true);
    assert.deepEqual(sp.localOpts(), { early: false, cap: 0 });
    sp.prewarm();
    assert.equal(pings, 0, 'Piper CPU provider never triggers VoiceStudio GPU pings');
    const reply = sp.start();
    reply.say('[sighing] Alles fertig.');
    reply.end();
    await new Promise((r) => setTimeout(r, 25));
    assert.ok(emitted.some((m) => m.kind === 'speech' && m.rate === Math.round(PIPER_RATE * PIPER_PROFILES.marvin.playScale)));
    assert.ok(emitted.some((m) => m.kind === 'speech' && m.end === true));
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
}

// 3. Real installed Piper smoke check (runs when binary & German models are installed on this host)
const realStatus = piperStatus();
if (realStatus.ok) {
  for (const prof of ['jarvis', 'marvin']) {
    let bytes = 0, gotRate = 0;
    await new Promise((resolve, reject) => {
      const v = new PiperVoice({
        profile: prof,
        onAudio: (pcm, rate) => { bytes += pcm.length; gotRate = rate; },
        onEnd: resolve,
        onError: reject,
      }).open();
      v.say(prof === 'marvin' ? '[sighing] Ich erledige das ja schon.' : 'Sehr wohl, Systeme bereit.');
      v.end();
    });
    assert.ok(bytes > 8000, `real Piper ${prof} emitted PCM audio (${bytes} bytes)`);
    assert.equal(gotRate, Math.round(PIPER_RATE * PIPER_PROFILES[prof].playScale));
  }
}

console.log('piper CPU TTS tests: passed');
