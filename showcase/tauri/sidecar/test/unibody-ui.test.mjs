// Tests for dual-edition UI separation (Unibody MK-IV vs Original Pixel-LED), Windows aliases & modular assets.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { clampUnibodySize, coerceUiStyle, coerceUnibodyFinish, makeEditionManifest, serializeEditionManifestJs } from '../ui-edition.mjs';
import { resolveWinApp, resolveWinTarget } from '../win-open.mjs';
import { buildTrayMenu } from '../workflows.mjs';
import { ASK, BLOCK, SAFE, checkOpen } from '../safety.mjs';
import { createTools, typedAddress } from '../tools.mjs';

const read = (p) => fs.readFileSync(fileURLToPath(new URL(p, import.meta.url)), 'utf8');

// 1. Modular edition manifest separation
{
  const both = makeEditionManifest('both');
  assert.deepEqual(both.availableStyles, ['unibody', 'classic']);
  assert.equal(coerceUiStyle('classic', both), 'classic');
  assert.equal(coerceUiStyle('unknown', both), 'unibody');

  const onlyUni = makeEditionManifest('unibody');
  assert.deepEqual(onlyUni.availableStyles, ['unibody']);
  assert.equal(coerceUiStyle('classic', onlyUni), 'unibody');

  const onlyClassic = makeEditionManifest('classic');
  assert.deepEqual(onlyClassic.availableStyles, ['classic']);
  assert.equal(coerceUiStyle('unibody', onlyClassic), 'classic');
  assert.match(serializeEditionManifestJs('unibody'), /__JARVIS_EDITION_MANIFEST__/);
  assert.equal(clampUnibodySize(20), 56);
  assert.equal(clampUnibodySize(999), 104);
  assert.equal(coerceUnibodyFinish('titanium'), 'titanium');
  assert.equal(coerceUnibodyFinish('invalid'), 'spaceblack');
}

// 2. Windows 11 & Office alias resolution + safety rules
{
  assert.equal(resolveWinTarget('Einstellungen'), 'ms-settings:');
  assert.equal(resolveWinTarget('Rechner'), 'calc.exe');
  assert.equal(resolveWinTarget('LibreOffice Writer'), 'swriter.exe');
  assert.equal(resolveWinTarget('Google Docs'), 'https://docs.google.com');
  assert.equal(resolveWinTarget('Google Sheets'), 'https://sheets.google.com');
  assert.equal(resolveWinApp('browser'), '');
  assert.equal(resolveWinApp('Google Chrome'), 'chrome');

  const WH = 'C:\\Users\\ken';
  assert.equal(checkOpen('shell:downloads', WH).level, SAFE);
  assert.equal(checkOpen('spotify:track:123', WH).level, SAFE);
  assert.equal(checkOpen('C:\\Program Files\\LibreOffice\\program\\swriter.exe', WH).level, SAFE);
  assert.equal(checkOpen('shell:unknown', WH).level, BLOCK);
  assert.equal(checkOpen('C:\\Users\\ken\\Downloads\\evil.exe', WH).level, BLOCK);
  assert.equal(typedAddress('Edge', [{ do: 'key', key: 'ctrl+l' }, { do: 'type', text: 'example.com' }, { do: 'key', key: 'return' }]), 'example.com');
}

// 3. Inline 1-click Freigabe (`ensureActions`) when allowActions starts false
{
  let allow = false;
  const asks = [];
  const { tools } = createTools({
    allowActions: () => allow,
    onEnableActions: (on) => { allow = !!on; },
    ui: () => {},
    ask: async (q) => { asks.push(q); return 'Dauerhaft erlauben'; },
    openUrl: () => {},
    onCommitments: () => {},
    showList: () => {},
    fmtWhen: String,
    commitmentsText: () => '',
    userName: 'Tester',
  });
  const runCmd = tools.find((t) => t.name === 'run_command');
  const out = await runCmd.execute({ command: 'echo ok' }, {});
  assert.equal(allow, true, 'durable approval turns on allowActions');
  assert.ok(asks.length >= 1, 'asked interactive confirmation before running');
  assert.match(out, /ok/);
}

// 4. Tray menu switcher & actions toggle
{
  const itemsBoth = buildTrayMenu({ lang: 'de', actions: true, uiStyle: 'unibody', availableStyles: ['unibody', 'classic'] });
  assert.ok(itemsBoth.some((i) => i.id === 'actions' && i.checked === true));
  assert.ok(itemsBoth.some((i) => i.id === 'sub:uistyle' && i.items.some((x) => x.id === 'setstyle:classic')));
  const itemsSingle = buildTrayMenu({ lang: 'de', uiStyle: 'unibody', availableStyles: ['unibody'] });
  assert.ok(!itemsSingle.some((i) => i.id === 'sub:uistyle'), 'single-edition tray hides switcher');
}

// 5. Offline UI files syntax & zero external CDNs check
{
  for (const rel of [
    '../../../desktop.html',
    '../../../panel/index.html',
    '../../../onboarding/index.html',
    '../../../jarvis/hardware-studio.html',
    '../../../jarvis/command-center.html',
    '../../../jarvis/live-wallpaper.html',
    '../../../jarvis/viz-3d.html',
  ]) {
    const html = read(rel);
    assert.ok(!/https?:\/\/(?:cdn|unpkg|cdnjs|fonts\.googleapis)/i.test(html), `${rel} uses zero external CDNs`);
  }
  const desktopHtml = read('../../../desktop.html');
  assert.ok(desktopHtml.indexOf('three.bundle.js') < desktopHtml.indexOf('unibody-sidekick.js'), 'desktop.html loads three.bundle.js before unibody-sidekick.js');
  assert.ok(desktopHtml.indexOf('unibody-3d.js') < desktopHtml.indexOf('unibody-sidekick.js'), 'desktop.html loads unibody-3d.js before unibody-sidekick.js');

  const uiEdCode = read('../../../jarvis/ui-edition.js');
  const sb = { globalThis: {}, window: {}, document: { documentElement: { dataset: {} }, body: { dataset: {} } } };
  sb.globalThis = sb;
  vm.runInNewContext(uiEdCode, sb);
  sb.JarvisEdition.applyDocumentStyle('unibody', 'titanium');
  assert.equal(sb.document.documentElement.dataset.uiStyle, 'unibody');
  assert.equal(sb.document.documentElement.dataset.unibodyFinish, 'titanium');
}

// 6. 3D Torso-Bot face & chest OLED display renderer
{
  const faceCode = read('../../../jarvis/unibody-face.js');
  const noop = () => {};
  const fakeGrad = { addColorStop: noop };
  const fakeCtx = {
    save: noop, restore: noop, setTransform: noop, translate: noop, rotate: noop, scale: noop, clip: noop, clearRect: noop, fillRect: noop,
    beginPath: noop, arc: noop, fill: noop, stroke: noop, strokeRect: noop,
    moveTo: noop, lineTo: noop, arcTo: noop, quadraticCurveTo: noop, closePath: noop, roundRect: noop,
    fillText: noop, measureText: (s) => ({ width: String(s).length * 14 }),
    createLinearGradient: () => fakeGrad, createRadialGradient: () => fakeGrad,
  };
  const fakeCanvas = { width: 512, height: 340, clientWidth: 512, clientHeight: 340, getContext: () => fakeCtx };
  const sb = { globalThis: {}, window: { devicePixelRatio: 1 }, Math };
  sb.globalThis = sb;
  vm.runInNewContext(faceCode, sb);
  const face = sb.Jarvis.unibodyFace.create(fakeCanvas);
  for (const st of ['standby', 'listening', 'thinking', 'speaking', 'scanning']) {
    face.setState(st);
    face.setGaze(0.4, -0.2);
    face.draw(0.016);
  }
  const chest = sb.Jarvis.unibodyFace.createChest(fakeCanvas);
  chest.setState('speaking');
  chest.setDisplay({ tag: 'ANTWORT', text: 'Klares Webdesign und 3D-Gesicht aktiv' });
  chest.draw(0.016);
  assert.ok(typeof sb.Jarvis.unibodyFace.createChest === 'function', 'createChest renderer exported');
  assert.equal(typeof sb.Jarvis.unibodyFace.drawMarvin, 'function', 'drawMarvin face renderer exported');
  assert.equal(typeof sb.Jarvis.unibodyFace.drawMarvinEyes, 'function', 'drawMarvinEyes renderer exported');
  for (const st of ['standby', 'speaking', 'scanning', 'thinking']) sb.Jarvis.unibodyFace.drawMarvin(fakeCanvas, st, false, 0.3, -0.2, 0.5, st === 'thinking');
  for (const mode of ['depressed', 'listening', 'thinking', 'speaking', 'annoyed', 'floating']) sb.Jarvis.unibodyFace.drawMarvinEyes(fakeCanvas, { mode, t: 0.4, sigh: true, sighProgress: 0.3 });

  const u3dCode = read('../../../jarvis/unibody-3d.js');
  assert.ok(!/\btorsoGroup\b|\bhandGeo\b|\bhoverRing\b/.test(u3dCode), 'unibody-3d renders pure head without torso or arms');
  assert.match(u3dCode, /setGaze[\s\S]*headGroup\.rotation\.y/, 'unibody-3d animates head rotation toward cursor');
  assert.ok(!/offsetParent/.test(u3dCode), 'unibody-3d avoids per-frame synchronous offsetParent reflow');

  const offCanvas = { width: 320, height: 204, clientWidth: 0, clientHeight: 0, getContext: () => fakeCtx };
  const sbHi = { globalThis: {}, window: { devicePixelRatio: 2 }, Math };
  sbHi.globalThis = sbHi;
  vm.runInNewContext(faceCode, sbHi);
  const fOff = sbHi.Jarvis.unibodyFace.create(offCanvas);
  fOff.setGaze(0.8, -0.5);
  fOff.draw(0.016);
  fOff.draw(0.016);
  assert.equal(offCanvas.width, 320, 'offscreen WebGL texture canvas never scales exponentially by dpr');
}

// 7. Second-Brain Info/Privat-Trennung, Pfad-Mitnahme, Tray-Submenüs & Security-Regressionen
{
  const os = await import('node:os');
  const path = await import('node:path');
  const { secondBrainBlock, copyBrain } = await import('../secondbrain.mjs');
  const { foldPrompt, memoryPrompt } = await import('../brain.mjs');
  const { classifyCommand } = await import('../safety.mjs');

  const tmpHome = fs.mkdtempSync(path.join(os.tmpdir(), 'jarvis-sb-'));
  try {
    const oldDir = path.join(tmpHome, 'OldBrain');
    const newDir = path.join(tmpHome, 'NewBrain');
    const infoDir = path.join(tmpHome, 'InfoBrain');
    const privDir = path.join(tmpHome, 'PrivatAdmin');
    fs.mkdirSync(path.join(oldDir, '_context'), { recursive: true });
    fs.mkdirSync(infoDir, { recursive: true });
    fs.mkdirSync(privDir, { recursive: true });
    fs.writeFileSync(path.join(oldDir, 'AGENTS.md'), '# Regeln\n', 'utf8');
    fs.writeFileSync(path.join(oldDir, '_context', 'note.md'), 'Hallo', 'utf8');

    const cp = copyBrain(oldDir, newDir, tmpHome);
    assert.equal(cp.ok, true, 'copyBrain migrates existing Second Brain files on path change');
    assert.ok(fs.existsSync(path.join(newDir, '_context', 'note.md')), 'copied _context/note.md exists in new root');
    assert.ok(fs.existsSync(path.join(oldDir, '_context', 'note.md')), 'source files remain untouched');

    const privOpts = { infoFolders: [infoDir], privateFolders: [privDir], shareLocalData: true, shareCloudData: false };
    const localBlock = secondBrainBlock(null, { ...privOpts, isLocal: true });
    assert.match(localBlock, /Info-Brain/i, 'local AI sees Info-Brain folders');
    assert.match(localBlock, /Admin-\/Privat-Brain/i, 'local AI sees Privat-Brain folders when shareLocalData=true');

    const cloudBlocked = secondBrainBlock(null, { ...privOpts, isLocal: false });
    assert.match(cloudBlocked, /Datenfreigabe für normale Cloud-KI.*deaktiviert/i, 'cloud AI is told cloud data sharing is disabled');
    assert.doesNotMatch(cloudBlocked, new RegExp(privDir.replace(/\\/g, '\\\\')), 'private folder path is strictly withheld from cloud AIs');

    const cloudInfo = secondBrainBlock(oldDir, { ...privOpts, shareCloudData: true, isLocal: false });
    assert.match(cloudInfo, /Info-Brain/i, 'cloud AI sees Info-Brain when shareCloudData=true');
    assert.doesNotMatch(cloudInfo, new RegExp(privDir.replace(/\\/g, '\\\\')), 'cloud AI NEVER receives privateFolders even when shareCloudData=true');
  } finally {
    fs.rmSync(tmpHome, { recursive: true, force: true });
  }

  assert.match(memoryPrompt('KAndr', 'de'), /ausschließlich auf Deutsch/i, 'German memory extraction rule active');
  assert.match(foldPrompt('KAndr', 'de'), /summary in German/i, 'foldPrompt honors German output lang');

  const menuBoth = buildTrayMenu({ lang: 'de', uiStyle: 'unibody', availableStyles: ['unibody', 'classic'] });
  const vizSub = menuBoth.find((x) => x.id === 'sub:viz3d');
  assert.equal(vizSub.items.length, 3, 'sub:viz3d keeps exact 3 entries');
  const styleSub = menuBoth.find((x) => x.id === 'sub:uistyle');
  assert.ok(styleSub.items.some((x) => x.id === 'hardware_studio'), 'hardware_studio lives under sub:uistyle');

  assert.equal(classifyCommand('cmd /c echo ok', 'C:\\Users\\ken').level, ASK, 'cmd /c wrapper is never SAFE');
  assert.equal(classifyCommand('c^m^d /c format D:', 'C:\\Users\\ken').level, BLOCK, 'caret-obfuscated dangerous shell command blocked');
  assert.equal(classifyCommand('powershell -Command "rm -rf ~"', 'C:\\Users\\ken').level, BLOCK, 'powershell -Command dangerous command blocked');
  assert.equal(checkOpen('C:/Program Files/LibreOffice/program/swriter.exe', 'C:\\Users\\ken').level, SAFE, 'forward-slash Windows Office path allowed');
}

// 8. Marvin 3D Robot, TTS-Beat-Gruppen, Dynamische Projektbenennung & Klickblockaden-Schutz
{
  const { coerceUnibodyModel } = await import('../ui-edition.mjs');
  const { GEMINI_UNIBODY_VOICES } = await import('../gemini.mjs');
  const { BEATS_DE, MARVIN_BEATS_DE, PROVIDERS, beatsForProfile, createSpeaker } = await import('../speaker.mjs');

  assert.equal(coerceUnibodyModel('marvin'), 'marvin');
  assert.equal(coerceUnibodyModel('head'), 'head');
  assert.equal(coerceUnibodyModel('unknown'), 'marvin');
  assert.equal(GEMINI_UNIBODY_VOICES.marvin, 'Algenib', 'Marvin defaults to deep melancholic Algenib voice');

  const deMarvin = beatsForProfile({ lang: 'de', marvin: true });
  assert.deepEqual(deMarvin.groups, MARVIN_BEATS_DE, 'Marvin DE uses melancholic beat groups');
  assert.ok(Array.isArray(deMarvin.all) && deMarvin.all.length === 29, 'Marvin DE flattens all 29 categorized beat & sigh phrases');
  for (const cat of ['open', 'search', 'research', 'think', 'sigh']) {
    assert.ok(Array.isArray(deMarvin.groups[cat]) && deMarvin.groups[cat].length >= 2, `Marvin DE has beat phrases for ${cat}`);
  }
  assert.deepEqual(beatsForProfile({ lang: 'de', marvin: false }), BEATS_DE);

  const emitted = [];
  const cachedBeats = Object.fromEntries(MARVIN_BEATS_DE.open.concat(MARVIN_BEATS_DE.sigh).map((p, i) => [p, Buffer.from([10 + i, 0, 20 + i, 0]).toString('base64')]));
  const openPcms = new Set(Object.values(cachedBeats));
  class StubVoice { open() { return this; } say() {} end() {} abort() {} }
  const speaker = createSpeaker({
    beatPhrases: deMarvin,
    beatStore: { read: () => ({ rate: 24000, beats: cachedBeats }), write: () => {} },
    FishVoiceImpl: StubVoice,
    providers: { gemini: { ...PROVIDERS.gemini, Voice: StubVoice, warmDelay: 0, account: async () => ({ ok: true, credit: null }) } },
    bundled: () => null,
    emit: (m) => emitted.push(m),
    log: () => {},
  });
  speaker.setProvider('gemini'); speaker.setVoice('Algenib'); speaker.setKey('g-key');
  for (let i = 0; i < 4; i++) await new Promise((r) => setTimeout(r, 0));
  const turnVoice = speaker.start();
  assert.equal(turnVoice.beat('open'), true, 'categorized open beat plays from cache');
  assert.ok(openPcms.has(emitted.at(-1)?.pcm), 'categorized open beat selects PCM from Marvin open group');
  emitted.length = 0;
  const sighRes = speaker.playStandaloneBeat('sigh');
  assert.equal(sighRes.ok, true, 'standalone sigh beat works without LLM turn');
  assert.equal(sighRes.cached, true, 'standalone sigh beat plays directly from local audio cache');
  assert.ok(sighRes.text.length > 5 && emitted.some((e) => openPcms.has(e.pcm)) && emitted.some((e) => e.end === true), 'standalone sigh emits cached PCM and end marker');

  const desktopHtml = read('../../../desktop.html');
  assert.match(desktopHtml, /window\.Jarvis\?\.bootDesktop\s*&&\s*window\.Jarvis\?\.types\?\.length/, 'desktop.html boots desktop agent before tiles exist');
  assert.match(desktopHtml, /unibody-marvin-3d\.js/, 'desktop.html loads Marvin 3D script before unibody-3d.js');

  const mainRs = read('../../src-tauri/src/main.rs');
  assert.match(mainRs, /disable_drag_drop_handler\(\)/, 'Tauri panel/overlay disable native OLE drag-drop cursor block');
  assert.match(mainRs, /Some\("brand"\)/, 'Rust shell handles dynamic Marvin/Jarvis branding');

  const marvin3dCode = read('../../../jarvis/unibody-marvin-3d.js');
  assert.match(marvin3dCode, /unibodyMarvin3d/, 'unibody-marvin-3d exports mount module');
  assert.match(marvin3dCode, /setGaze/, 'unibody-marvin-3d supports gaze tracking');
  assert.match(marvin3dCode, /setMotion/, 'unibody-marvin-3d accepts screen motion velocity');

  const faceCtx = { globalThis: {} };
  faceCtx.globalThis = faceCtx;
  vm.runInNewContext(read('../../../jarvis/unibody-face.js'), faceCtx);
  const uf = faceCtx.Jarvis.unibodyFace;
  assert.equal(typeof uf.animateMarvin, 'function', 'unibody-face exports animateMarvin');
  assert.equal(typeof uf.stepSidekickFollow, 'function', 'unibody-face exports stepSidekickFollow');

  const follow = {};
  let fx = 100, fy = 100, peakVx = 0, lastVx = 0;
  const f1 = uf.stepSidekickFollow(follow, fx, fy, 900, 100, 900, 100, true, 130, 800, 1 / 60);
  assert.ok(f1.bx - fx < 6 && f1.vx > 0, 'follow starts lazily instead of teleporting after cursor');
  fx = f1.bx; fy = f1.by;
  for (let i = 0; i < 180; i++) {
    const r = uf.stepSidekickFollow(follow, fx, fy, 900, 100, 900, 100, true, 130, Math.hypot(900 - fx, 100 - fy), 1 / 60);
    fx = r.bx; fy = r.by; peakVx = Math.max(peakVx, r.vx); lastVx = r.vx;
  }
  assert.ok(fx > 720 && peakVx <= 325 && lastVx < peakVx * 0.85, 'follow trots calmly across wide distance (capped ~320px/s) and tapers at the end');
  let fStop = { vx: 1, vy: 0 };
  for (let i = 0; i < 60; i++) {
    fStop = uf.stepSidekickFollow(follow, fx, fy, fx, fy, fx, fy, true, 130, 20, 1 / 60);
    fx = fStop.bx; fy = fStop.by;
  }
  assert.equal(fStop.vx, 0, 'follow brakes cleanly once inside reach zone');

  const mkVec = () => ({ x: 0, y: 0, z: 0, set(a, b, c) { this.x = a; this.y = b; this.z = c; } });
  const mkPart = () => ({ position: mkVec(), rotation: mkVec() });
  const parts = { root: mkPart(), headG: mkPart(), legs: [mkPart(), mkPart()], arms: [mkPart(), mkPart()], towelPivot: mkPart() };
  const mSt = { mode: 'depressed', gx: 0.4, gy: 0, vx: 380, vy: 0, wa: 0, wp: 0, yaw: 0, track: true, sigh: false, sp: 0, t: 0 };
  for (let i = 0; i < 36; i++) { mSt.t += 1 / 60; uf.animateMarvin(parts, mSt, 1 / 60); }
  assert.ok(parts.root.rotation.y > 0.4, 'moving right turns Marvin yaw positively toward cursor');
  assert.ok(Math.abs(parts.legs[0].rotation.x - parts.legs[1].rotation.x) > 0.15, 'legs alternate while trotting');
  assert.ok(Math.abs(parts.arms[0].rotation.x - parts.arms[1].rotation.x) > 0.12, 'arms counter-swing while trotting');
  assert.ok(parts.towelPivot.rotation.x > 0.05, 'towel trails gently backward during trot');

  mSt.vx = -380;
  for (let i = 0; i < 48; i++) { mSt.t += 1 / 60; uf.animateMarvin(parts, mSt, 1 / 60); }
  assert.ok(parts.root.rotation.y < -0.4, 'moving left turns Marvin yaw negatively toward cursor');

  mSt.vx = 0; mSt.vy = 0; mSt.gx = 0;
  for (let i = 0; i < 140; i++) { mSt.t += 1 / 60; uf.animateMarvin(parts, mSt, 1 / 60); }
  assert.ok(Math.abs(parts.root.rotation.y) < 0.08 && Math.abs(parts.legs[0].rotation.x) < 0.05, 'Marvin settles back to front-facing idle when stopped');

  const trayMarvin = buildTrayMenu({ lang: 'de', name: 'Marvin', uiStyle: 'unibody', unibodyModel: 'marvin', availableStyles: ['unibody', 'classic'] });
  const styleItems = trayMarvin.find((x) => x.id === 'sub:uistyle').items;
  assert.equal(styleItems.find((x) => x.id === 'unibody_model:marvin')?.checked, true, 'Tray marks Marvin 3D model active');
  assert.equal(styleItems.find((x) => x.id === 'unibody_model:head')?.checked, false, 'Tray unchecks Head when Marvin active');

  // Global standby command stops Live calls, sidecar, Classic tiles & Unibody cleanly
  const { createLiveCall } = await import('../livecall.mjs');
  const { isStandbyCommand } = await import('../wakename.mjs');
  let stoppedLive = false, emitEv;
  const uiLog = [];
  const lc = createLiveCall({
    makeBrain: (_emit) => { emitEv = _emit; return { start: () => {}, stop: () => { stoppedLive = true; }, pushAudio: () => {}, pushImage: () => {} }; },
    ui: (m) => uiLog.push(m), send: () => {}, ask: async () => null, toClassic: () => {},
    onUserText: (text) => (isStandbyCommand(text) ? lc.hangUp('standby') : null),
  });
  await lc.toggle();
  emitEv({ type: 'caption', who: 'user', text: 'Hey Marvin, geh in Standby', done: true });
  assert.equal(stoppedLive, true, 'live caption standby command hangs up active Gemini Live call');
  assert.ok(uiLog.some((x) => x.kind === 'live' && x.state === 'closed'), 'live standby emits live:closed');

  const hostJs = read('../../../jarvis/host.js');
  assert.match(hostJs, /if \(m\.kind === 'standby'\)/, 'host.js handles global standby message');
  const sidekickJs = read('../../../jarvis/unibody-sidekick.js');
  assert.match(sidekickJs, /standby:\s*\(\)\s*=>/, 'unibody-sidekick.js exposes standby()');
  const sidekickMjs = read('../sidekick.mjs');
  assert.match(sidekickMjs, /function enterGlobalStandby\(/, 'sidekick.mjs implements enterGlobalStandby');
  assert.match(sidekickMjs, /liveSpeechLang/, 'sidekick.mjs resolves German fallback for Live calls when speechLang is auto');
  assert.match(sidekickMjs, /NEVER address .* as "Sir"/, 'sidekick.mjs forbids Butler Sir wording in Marvin mode');

  // Cached beats load before warmDelay and playCachedBeat works at 0 tokens for Live tool calls
  let voiceOpened = 0;
  class SpyVoice extends StubVoice { constructor(o) { super(o); voiceOpened++; } }
  const cachedEmits = [];
  const spFast = createSpeaker({
    beatPhrases: deMarvin,
    beatStore: { read: () => ({ rate: 24000, beats: cachedBeats }), write: () => {} },
    FishVoiceImpl: SpyVoice,
    providers: { gemini: { ...PROVIDERS.gemini, Voice: SpyVoice, warmDelay: 15_000, account: async () => ({ ok: true, credit: null }) } },
    bundled: () => null,
    emit: (m) => cachedEmits.push(m),
    log: () => {},
  });
  spFast.setProvider('gemini'); spFast.setVoice('Algenib'); spFast.setKey('g-key');
  for (let i = 0; i < 4; i++) await new Promise((r) => setTimeout(r, 0));
  const fastBeat = spFast.playCachedBeat('open');
  assert.equal(fastBeat.ok, true, 'disk-cached beats play immediately despite 15s warmDelay');
  assert.equal(fastBeat.cached, true, 'playCachedBeat strictly uses cached audio');
  assert.ok(fastBeat.durationMs >= 0 && voiceOpened === 0, 'playCachedBeat emits 0 live TTS socket calls');

  assert.equal(lc.hasTurnAudio?.(), false, 'new live turn has no turn audio before reply');
  lc.noteExternalAudio?.(1200);

  // Mouse interaction rules, shared UI click-through in unibody, wallpaper layout safety, and standby badge + tool
  assert.match(hostJs, /const sharedUiHit\s*=/, 'host.js checks shared UI hit areas even in unibody mode');
  assert.match(hostJs, /isUnibody\(\)\s*\?\s*sharedUiHit\(/, 'overlay Allow/Auto/Dont-allow panel remains clickable during unibody mode');
  const agentHomeJs = read('../../../jarvis/agent-home.js');
  assert.match(agentHomeJs, /\.ah-btns\s*\{[^}]*flex-wrap:\s*wrap/, 'agent-home buttons wrap instead of clipping on 300px card');
  const wallHtml = read('../../../jarvis/live-wallpaper.html');
  assert.ok(!/left:\s*28px;\s*top:\s*28px;/.test(wallHtml), 'live-wallpaper HUD does not start over top-left desktop folders');
  assert.match(wallHtml, /relayout\(\);\s*resize\(\);/, 'live-wallpaper computes free HUD corner immediately on boot');
  assert.match(sidekickJs, /hitEl\.addEventListener\('contextmenu',\s*\(e\)\s*=>\s*\{\s*e\.preventDefault\(\);\s*e\.stopPropagation\(\);\s*if\s*\(!e\.ctrlKey\)/, 'Ctrl+Right-Click prevents default contextmenu on Marvin hitbox');
  assert.match(hostJs, /addEventListener\('contextmenu'[\s\S]*e\.ctrlKey\s*&&\s*isUnibody\(\)/, 'host.js blocks browser contextmenu on Ctrl+Right-Click in unibody mode');
  assert.match(mainRs, /SetWindowsHookExW\(14,\s*ctrl_rclick_hook/, 'main.rs suppresses Windows OS right-click menu during unibody Ctrl+Right-Click via WH_MOUSE_LL');
  assert.match(sidekickJs, /e\.button === 1/, 'middle mouse button handles mark/drag');
  assert.match(sidekickJs, /id:\s*'panel'/, 'right-click opens settings panel');
  assert.match(sidekickJs, /action:\s*'talk'/, 'left double-click starts normal voice talk');
  assert.match(sidekickJs, /is-standby/, 'unibody displays visible Standby badge state');
  assert.match(read('../../../jarvis/unibody.css'), /\.ub-standby-badge/, 'unibody.css styles visible Standby badge');
  assert.match(sidekickMjs, /name:\s*'enter_standby'/, 'sidecar registers enter_standby tool for live/classic');
  assert.match(sidekickMjs, /function wakeFromStandby\(/, 'sidecar handles waking Marvin cleanly from standby');
  assert.equal(isStandbyCommand('Standby-Modus funktioniert nicht.'), false, 'bug complaint about standby does not misfire standby');
  assert.equal(isStandbyCommand('Hey Marvin, geh in den Standby-Modus'), true, 'explicit standby-modus command matches');

  // Subtle thinking background music, auto-ducking under speech, and UI toggles
  const gains = [], targets = [], stoppedNodes = [];
  let speaking = false;
  const fakeGain = () => {
    const g = {
      gain: {
        value: 0.048,
        setValueAtTime(v) { this.value = v; gains.push(v); },
        linearRampToValueAtTime(v) { this.value = v; gains.push(v); },
        exponentialRampToValueAtTime() {},
        cancelScheduledValues() {},
        setTargetAtTime(v) { this.value = v; targets.push(v); },
      },
      connect() {},
    };
    return g;
  };
  class FakeAC {
    constructor() { this.state = 'running'; this.currentTime = 1; this.sampleRate = 44100; this.destination = {}; }
    resume() { return Promise.resolve(); }
    createBiquadFilter() { return { type: '', frequency: { value: 0, setValueAtTime() {}, exponentialRampToValueAtTime() {} }, Q: { value: 0 }, connect() {} }; }
    createGain() { return fakeGain(); }
    createPeriodicWave() { return {}; }
    createBuffer() { return { getChannelData: () => new Float32Array(22050) }; }
    createOscillator() { return { type: '', frequency: { setValueAtTime() {}, exponentialRampToValueAtTime() {} }, setPeriodicWave() {}, connect() {}, start() {}, stop(when) { stoppedNodes.push(when); } }; }
    createBufferSource() { return { buffer: null, connect() {}, start() {}, stop() {} }; }
  }
  const sfxWin = {
    window: null,
    AudioContext: FakeAC,
    JARVIS_AUTOSOUND: true,
    localStorage: { getItem: () => null, setItem() {} },
    addEventListener() {},
    setInterval: () => 1, clearInterval() {},
    setTimeout: () => 1, clearTimeout() {},
    Jarvis: { voiceOut: { playing: () => speaking } },
  };
  sfxWin.window = sfxWin;
  vm.runInNewContext(read('../../../jarvis/sfx.js'), sfxWin);
  assert.equal(sfxWin.Jarvis.sfx.musicEnabled, true, 'background music defaults to enabled');
  assert.equal(sfxWin.Jarvis.sfx.startTheme('marvin', true), true, 'thinking theme starts when enabled');
  assert.ok(stoppedNodes.length >= 10, 'thinking theme schedules finite 4s motif notes');
  sfxWin.Jarvis.sfx.duckTheme(true);
  assert.ok(targets.some((v) => v < 0.02), 'duckTheme lowers background music gain while assistant speaks');
  sfxWin.Jarvis.sfx.duckTheme(false);
  assert.ok(targets.some((v) => v > 0.04), 'duckTheme restores subtle background level after speech');
  sfxWin.Jarvis.sfx.setMusic(false);
  assert.equal(sfxWin.Jarvis.sfx.musicEnabled, false, 'UI switch disables thinking background music');
  assert.equal(sfxWin.Jarvis.sfx.startTheme('cosmos', true), false, 'disabled music does not start');
  sfxWin.Jarvis.sfx.stopTheme();

  assert.match(hostJs, /beginThinkingMusic/, 'host.js schedules subtle thinking music during think/tool/live thinking');
  assert.match(hostJs, /m\.kind === 'music'/, 'host.js syncs music toggle from sidecar');
  const menuJs = read('../../../jarvis/unibody-menu.js');
  assert.match(menuJs, /♪ Musik/, 'unibody quick menu includes music toggle button');
  assert.match(sidekickMjs, /backgroundMusic/, 'sidecar persists backgroundMusic preference');
  assert.match(read('../../../panel/panel.js'), /Thinking background music/, 'settings panel exposes background music toggle');
  assert.match(read('../../../jarvis/i18n.js'), /Hintergrundmusik beim Denken/, 'German i18n translates background music toggle');

  // Bubble / card placement beside Marvin (never stuck at top-left 0,0)
  assert.match(menuJs, /clampBox\(s1Card,\s*lastBx,\s*lastBy/, 'Stage-1 reply bubble clamps beside Marvin immediately');
  assert.match(menuJs, /hasVisible:/, 'unibody menu exposes hasVisible for Stage-1 bubble tracking');
  assert.match(sidekickJs, /menu\?\.hasVisible\?\.\(\)/, 'sidekick step tracks Stage-1 bubble beside Marvin');
  assert.match(read('../../../jarvis/unibody-markdown.js'), /x \+ bodySize \/ 2 > innerWidth \* 0\.54/, 'Markdown reader opens beside Marvin rather than far top-left');
  assert.match(read('../../../jarvis/ink.js'), /R\.unibody\.rects/, 'ink cards avoid and prefer landing right beside Unibody Marvin');
  const mvParts = {
    root: { position: { y: 0 }, rotation: { x: 0, y: 0, z: 0 } },
    chestG: { rotation: { x: 0 } },
    headG: { rotation: { set(x, y, z) { this.x = x; this.y = y; this.z = z; }, x: 0, y: 0, z: 0 } },
    legs: [{ rotation: { x: 0, z: 0 }, userData: { ankle: { rotation: { x: 0 } } } }, { rotation: { x: 0, z: 0 }, userData: { ankle: { rotation: { x: 0 } } } }],
    arms: [
      { rotation: { set(x, y, z) { this.x = x; this.y = y; this.z = z; }, x: 0, y: 0, z: 0 }, userData: { elbow: { rotation: { x: 0 } } } },
      { rotation: { set(x, y, z) { this.x = x; this.y = y; this.z = z; }, x: 0, y: 0, z: 0 }, userData: { elbow: { rotation: { x: 0 } } } },
    ],
  };
  const mvCtx = { Jarvis: {} };
  vm.runInNewContext(read('../../../jarvis/unibody-face.js'), mvCtx);
  const mvSt = { mode: 'depressed', t: 1.5, gx: 0, gy: 0, vx: 0, vy: 0, track: false };
  for (let i = 0; i < 60; i++) { mvSt.t += 0.03; mvCtx.Jarvis.unibodyFace.animateMarvin(mvParts, mvSt, 0.03); }
  assert.ok(mvParts.headG.rotation.x > 0.18 && mvParts.chestG.rotation.x > 0.06, 'depressed idle lowers head and chest slouch like movie Marvin');
  mvSt.vx = 180;
  for (let i = 0; i < 40; i++) { mvSt.t += 0.03; mvCtx.Jarvis.unibodyFace.animateMarvin(mvParts, mvSt, 0.03); }
  assert.ok(Math.abs(mvParts.legs[0].userData.ankle.rotation.x) > 0.02 && mvParts.arms[0].userData.elbow.rotation.x < -0.1, 'walking articulates ankle and elbow chain alongside hip and shoulder');
  mvSt.vx = 0; mvSt.mode = 'speaking'; mvSt.voiceLevel = 0.85;
  for (let i = 0; i < 30; i++) { mvSt.t += 0.03; mvCtx.Jarvis.unibodyFace.animateMarvin(mvParts, mvSt, 0.03); }
  assert.ok(mvParts.headG.rotation.x > 0.15 && mvParts.arms[0].userData.elbow.rotation.x < -0.25, 'speaking keeps heavy head droop and bends elbows with voiceLevel');
  const m3dJs = read('../../../jarvis/unibody-marvin-3d.js');
  assert.match(m3dJs, /trimMat/, 'Marvin 3D uses dedicated reactive trimMat for forehead and ear rings only');
  assert.match(m3dJs, /TRIM_COLS/, 'Marvin 3D sets contrasting trim colors distinct from eye colors');
  assert.match(m3dJs, /LinearMipmapLinearFilter[\s\S]*alphaTest:\s*0[\s\S]*R \* 1\.022/, 'Marvin 3D prevents black eye-rim flicker via mipmaps, smooth alpha & raised eye curvature');
  mvSt.vx = 0; mvSt.mode = 'depressed'; mvSt.clearThroat = true; mvSt.cp = 0.35; mvSt.sigh = false;
  for (let i = 0; i < 12; i++) { mvSt.t += 0.03; mvCtx.Jarvis.unibodyFace.animateMarvin(mvParts, mvSt, 0.03); }
  assert.ok(mvParts.arms[1].rotation.x < -0.1 && mvParts.arms[1].userData.elbow.rotation.x < -0.35, 'clearing throat lifts right towel hand toward face');
  const monR = mvCtx.Jarvis.unibodyFace.monitorEntryPos(2200, 420, -2560, 0, 190, 145, 2560, 1440, 52);
  assert.ok(monR.bx < 0 && monR.by === 420, 'moving left-to-right across monitors enters smoothly from the left edge at matching height');
  const monL = mvCtx.Jarvis.unibodyFace.monitorEntryPos(80, 420, 2560, 0, 190, 145, 2560, 1440, 52);
  assert.ok(monL.bx > 2300 && monL.by === 420, 'moving right-to-left across monitors enters smoothly from the right edge at matching height');
  const monOffset = mvCtx.Jarvis.unibodyFace.monitorEntryPos(2200, 420, -2560, -200, 190, 145, 2560, 1440, 52);
  assert.ok(monOffset.bx < 0 && monOffset.by === 220, 'horizontally misaligned dual monitors keep vertical alignment instead of jumping to top corner');

  // Left single-click quotes vs double-click talk + silent quote rotation + monitor anti-flash
  const silentQuotes = new Set();
  for (let i = 0; i < 6; i++) {
    const q = spFast.playStandaloneBeat('sigh', { audio: false });
    assert.equal(q.ok, false, 'silent sigh does not emit audio');
    assert.ok(q.text.length > 5, 'silent sigh still provides depressed German quote');
    silentQuotes.add(q.text);
  }
  assert.equal(silentQuotes.size, 6, 'silent sigh rotates quotes without repeats');

  const mkEl = (tag) => {
    const listeners = {}, cls = new Set();
    return {
      tag, style: { setProperty() {} }, listeners, children: [],
      classList: { toggle: (c, f) => (f ? cls.add(c) : cls.delete(c)), add: (c) => cls.add(c), delete: (c) => cls.delete(c), contains: (c) => cls.has(c) },
      setAttribute() {}, append(...args) { this.children.push(...args); },
      addEventListener(ev, fn) { (listeners[ev] ||= []).push(fn); },
      emit(ev, e = {}) { for (const fn of listeners[ev] || []) fn({ preventDefault() {}, stopPropagation() {}, ...e }); },
    };
  };
  const actionsSent = [];
  let sighs3d = 0;
  const skWin = {
    innerWidth: 1920, innerHeight: 1080, performance: { now: () => 100 }, requestAnimationFrame: () => 1,
    addEventListener() {}, setTimeout, clearTimeout,
    document: { createElement: (t) => mkEl(t), body: mkEl('body'), getElementById: () => null },
    Jarvis: {
      safe: { bottom: 48 },
      unibody3d: { mount: () => ({ dispose() {}, setPaused() {}, resize() {}, setState() {}, setFinish() {}, setMuted() {}, triggerSigh: () => { sighs3d++; } }) },
      unibodyFace: mvCtx.Jarvis.unibodyFace,
    },
  };
  skWin.globalThis = skWin;
  vm.runInNewContext(sidekickJs, skWin);
  skWin.Jarvis.unibody.bind({ send: (m) => actionsSent.push(m) });
  skWin.Jarvis.unibody.setConfig({ style: 'unibody', idleShow: true, model: 'marvin' });
  const botEl = skWin.document.body.children[0].children[0];
  const hitEl = botEl.children[2];
  hitEl.emit('click', { button: 0, detail: 1 });
  hitEl.emit('click', { button: 0, detail: 2 });
  hitEl.emit('dblclick', { button: 0 });
  await new Promise((r) => setTimeout(r, 270));
  assert.deepEqual(actionsSent.map((x) => x.action), ['talk'], 'double-click cancels single-click sigh timer and sends talk only');
  actionsSent.length = 0;
  hitEl.emit('click', { button: 0, detail: 1 });
  await new Promise((r) => setTimeout(r, 270));
  assert.deepEqual(actionsSent.map((x) => x.action), ['sigh'], 'left single-click sends sigh action');
  assert.equal(sighs3d, 1, 'left single-click triggers Marvin 3D sigh animation');

  skWin.Jarvis.unibody.onMonitorMove(0, 0, true);
  assert.equal(botEl.style.visibility, 'hidden', 'onMonitorMove(hold=true) hides Marvin immediately before move flush');
  skWin.Jarvis.unibody.onMonitorMove(-1920, 0, false);
  assert.equal(botEl.style.visibility, '', 'onMonitorMove(hold=false) reveals Marvin only after edge snap');
  const mTx = /translate3d\((-?\d+(?:\.\d+)?)px/.exec(botEl.style.transform || '');
  assert.ok(mTx && Number(mTx[1]) < 0, 'onMonitorMove applies connecting monitor edge transform before reveal');
  const [hx, hy, hw, hh] = skWin.Jarvis.unibody.rects()[0];
  assert.equal(skWin.Jarvis.unibody.ptrHit(hx - 12, hy + hh / 2), false, 'tight Marvin hitbox lets clicks pass through transparent side margins');
  assert.equal(skWin.Jarvis.unibody.ptrHit(hx + hw / 2, hy + hh / 2), true, 'tight Marvin hitbox matches visible figure center');

  const { coerceUnibodyFinish } = await import('../ui-edition.mjs');
  assert.equal(coerceUnibodyFinish('crimson'), 'crimson', 'supports crimson red Marvin finish alongside titanium and spaceblack');
  assert.equal(coerceUnibodyFinish('silver'), 'silver', 'supports silver Marvin finish');
  assert.equal(coerceUnibodyFinish('gold'), 'gold', 'supports gold Marvin finish');
  assert.match(m3dJs, /crimson:\s*\[/, 'Marvin 3D defines crimson red contrast palette');
  assert.match(m3dJs, /silver:\s*\[[\s\S]*gold:\s*\[/, 'Marvin 3D defines brushed silver and gold finishes');
  assert.match(m3dJs, /createMarvinJetpack/, 'Marvin 3D mounts 3D jetpack rig on torso');
  assert.match(m3dJs, /TRIM_COLS\s*=\s*\{[^}]*depressed:\s*'#38bdf8'/, 'Marvin keeps glowing forehead and ear trim rings lit in Standby');
  assert.match(hostJs, /__jarvisPreMove[\s\S]*onMonitorMove\?\.\(0,\s*0,\s*true\)/, 'host.js pre-hides unibody before monitor transition flush');
  assert.match(hostJs, /__jarvisMods\s*=/, 'host.js forwards global modifier state for Shift/Ctrl cursor click-through');
  assert.match(mainRs, /__jarvisPreMove[\s\S]*set_position/, 'main.rs triggers __jarvisPreMove before moving overlay monitor');
  assert.match(mainRs, /MON_GEN[\s\S]*dirX/, 'main.rs passes monitor entry direction and local cursor coords on cross-monitor moves');

  // Hysteresis, cursor evasion (including under Shift/Ctrl selection), mixed-DPI / triple-screen & 3D jetpack flight
  const fState = { lx: 300, ly: 300, prevBx: 300, prevBy: 300 };
  const tRight = mvCtx.Jarvis.unibodyFace.resolveSidekickTarget(fState, 500, 400, 300, 300, 193, 145, 1920, 1080, 52, 'marvin', 78);
  assert.equal(fState.sideX, 'right', 'parks to the right with clean cursor standoff');
  assert.ok(tRight.tx >= 560 && !tRight.evading, 'normal standoff keeps safe gap without self-triggering evasion');
  const tEvadeR = mvCtx.Jarvis.unibodyFace.resolveSidekickTarget(fState, 380, 370, 300, 300, 193, 145, 1920, 1080, 52, 'marvin', 78);
  assert.equal(tEvadeR.evading, true, 'cursor approaching left side of Marvin triggers calm evasion');
  assert.ok(tEvadeR.tx > 440, 'evasion pushes Marvin smoothly right away from left-side cursor without crossing it');
  const tEvadeL = mvCtx.Jarvis.unibodyFace.resolveSidekickTarget(fState, 415, 370, 300, 300, 193, 145, 1920, 1080, 52, 'marvin', 78);
  assert.equal(tEvadeL.evading, true, 'cursor approaching right side of Marvin triggers calm evasion');
  assert.ok(tEvadeL.tx < 230, 'evasion pushes Marvin smoothly left away from right-side cursor without crossing it');
  skWin.Jarvis.unibody.setMods({ ctrl: true, shift: true, lmb: true });
  assert.equal(skWin.Jarvis.unibody.ptrHit(hx + hw / 2, hy + hh / 2), false, 'Marvin lets clicks/selections pass through when Ctrl/Shift held');
  skWin.Jarvis.unibody.setMods({ ctrl: false, shift: false, lmb: false });

  const tripleMetaR = mvCtx.Jarvis.unibodyFace.monitorEntryPos(2400, 600, 0, 0, 193, 145, 3840, 2160, 52, { dirX: 1, dirY: 0, cx: 12, cy: 700 });
  assert.ok(tripleMetaR.bx < 0 && tripleMetaR.by > 500, 'triple-screen / 4K entry uses physical dirX and enters from left seam without opposite-edge jump');
  const jpFollow = { startJp: true, lx: 100, ly: 400, prevBx: 100, prevBy: 400 };
  const s1 = mvCtx.Jarvis.unibodyFace.stepSidekickFollow(jpFollow, 100, 400, 1200, 400, 950, 400, true, 185, 1100, 0.04, { iw: 1920, ih: 1080, jpReady: true });
  assert.equal(s1.jpPhase, 'strap', 'long jump begins by calmly strapping on the 3D jetpack');
  for (let i = 0; i < 32; i++) mvCtx.Jarvis.unibodyFace.stepSidekickFollow(jpFollow, s1.bx, s1.by, 1200, 400, 950, 400, true, 185, 1100, 0.04, { iw: 1920, ih: 1080, jpReady: true });
  const sFly = mvCtx.Jarvis.unibodyFace.stepSidekickFollow(jpFollow, 100, 400, 1200, 400, 950, 400, true, 185, 1100, 0.04, { iw: 1920, ih: 1080, jpReady: true });
  assert.equal(sFly.jpPhase, 'fly', 'transitions cleanly from strapping into gentle jetpack cruise');

  // MK-II Stil exklusiv für Marvin (J.A.R.V.I.S. bleibt Pixel-Art) + Studio-Umgebung + Live-HUD/Photo-Fixes
  const inkJs = read('../../../jarvis/ink.js');
  assert.match(inkJs, /MK2_THEMES\s*=\s*\{[\s\S]*titanium:[\s\S]*spaceblack:[\s\S]*crimson:[\s\S]*silver:[\s\S]*gold:/, 'ink.js provides MK-II themes across all 5 Marvin styles');
  assert.match(inkJs, /unibodyModel === 'marvin'/, 'ink.js restricts MK-II exclusively to Marvin while keeping Jarvis Pixel-Art');
  assert.match(inkJs, /fontOf[\s\S]*DISPLAYF[\s\S]*UIF/, 'ink.js converts Doto and Martian Mono fonts to modern sans UI fonts in MK-II mode');
  assert.equal(typeof mvCtx.Jarvis.unibodyFace.createStudioEnv, 'function', 'unibodyFace exports offline studio environment builder for luminous silver/gold PBR');
  assert.match(m3dJs, /createStudioEnv/, 'Marvin 3D attaches offline studio environment for metallic reflections');
  assert.match(read('../../../jarvis/live-wallpaper.html'), /wallParams\.get\('hudOnly'\)/, 'live-wallpaper honors ?hudOnly=1 synchronously before first canvas paint');
  assert.ok(!/activeModel = 'Gemini 2\.5 Flash'/.test(read('../../../jarvis/live-wallpaper.html')), 'live-wallpaper does not freeze stale Gemini 2.5 Flash placeholder');
  assert.match(read('../../src-tauri/voice-win/src/main.rs'), /if self\.live_mode[\s\S]*live_wake/, 'voice-win emits live_wake immediately when wake phrase heard in live_mode');
  assert.match(read('../livecall.mjs'), /wakeAfter\s*=\s*why === 'standby' \? 0/, 'live_wake immediately wakes from standby without settle delay');
  const { photoFor } = await import('../draw.mjs');
  const fakePng = Buffer.from([137, 80, 78, 71]);
  const hitPic = await photoFor({ query: 'Burgruine Wolfstein' }, {
    fetchImpl: async (u) => {
      if (/de\.wikipedia\.org\/api\/rest_v1/.test(u)) return new Response('{}', { status: 404 });
      if (/de\.wikipedia\.org\/w\/api\.php/.test(u)) return new Response(JSON.stringify({ query: { pages: { '1': { index: 0, title: 'Burgruine Wolfstein', thumbnail: { source: 'https://upload.wikimedia.org/test.png' } } } } }), { status: 200 });
      if (/upload\.wikimedia\.org\/test\.png/.test(u)) return new Response(fakePng, { status: 200, headers: { 'content-type': 'image/png' } });
      return new Response('{}', { status: 404 });
    },
  });
  assert.match(hitPic.src, /^data:image\/png;base64,/, 'photoFor resolves German queries via de.wikipedia search fallback');
  assert.ok(!/path = steppedPath\(/.test(inkJs.slice(inkJs.indexOf('function flowNode'))), 'Flow and Quiz cards use framePath/mkRoundPath instead of hardcoded steppedPath');
  assert.match(read('../../../jarvis/unibody.css'), /html\[data-ui-style="unibody"\]\[data-unibody-model="marvin"\][\s\S]*silver[\s\S]*gold/, 'unibody.css styles MK-II Buchdisplay across all 5 finishes');
  assert.match(read('../../../jarvis/agent-panel.js'), /data-unibody-model="marvin"/, 'agent-panel research card adapts to Marvin MK-II styles');
  assert.match(read('../../../jarvis/hardware-studio.html'), /data-finish="silver"[\s\S]*data-finish="gold"/, 'Hardware Studio exposes Keramik-Weiß, Anthrazit, Rot, Silber, and Gold');

  // Antworttext-Anzeige ein-/ausschaltbar (Stimme läuft weiter ohne Textfenster)
  assert.match(menuJs, /onToggleReplyText[\s\S]*Antworttext An.*Antworttext Aus/, 'Quick menu wires clear Antworttext toggle pill');
  assert.match(sidekickJs, /showReplyText\s*=[\s\S]*ev\.type === 'reply_text'/, 'unibody-sidekick honors replyText toggle');
  assert.match(hostJs, /m\.kind === 'reply_text'/, 'host.js syncs reply_text toggle for Classic and Unibody');
  assert.match(hostJs, /m\.kind === 'ui_style'[\s\S]*'replyText' in m/, 'host.js also syncs replyText when ui_style broadcasts');
  assert.match(sidekickMjs, /function setReplyText\([\s\S]*m\.action === 'reply_text'/, 'sidecar persists and broadcasts replyText toggle');
  const panelSrc = read('../../../panel/panel.js');
  assert.equal((panelSrc.match(/'replytext'\)/g) ?? []).length, 2, 'Settings exposes Antworttext toggle in both Speaking and General pages');
  const trayRt = buildTrayMenu({ lang: 'de', replyText: false, desktopHud: true, unibodyHideBot: true }).find((i) => i.id === 'reply_text');
  assert.deepEqual([trayRt?.label, trayRt?.checked], ['Antworttext anzeigen', false], 'Tray right-click menu includes localized reply_text toggle');

  // 3D-Figur ausblenden (Shortcut Strg+Alt+S + Einstellungen + Tray) & Bottom-Right HUD-Only ohne Live-Hintergrund
  const trayItems = buildTrayMenu({ lang: 'de', win: true, liveWallpaper: false, desktopHud: true, unibodyHideBot: true });
  assert.equal(trayItems.find((i) => i.id === 'desktophud')?.checked, true, 'Tray includes Desktop HUD toggle when live wallpaper is off');
  assert.equal(trayItems.find((i) => i.id === 'unibody_hidebot')?.checked, true, 'Tray includes hide-3D-robot toggle');
  assert.match(panelSrc, /ubhidebot/, 'Settings exposes toggle to hide 3D character completely while keeping voice & HUD');
  assert.match(read('../../../tauri/src-tauri/src/wallpaper.rs'), /primary_work_px[\s\S]*wa\.1 \+ wa\.3 - h - pad[\s\S]*only_changed/, 'HUD_ONLY docks cleanly bottom-right above taskbar and rebuilds on mode switch');
  skWin.Jarvis.unibody.summon('toggle');
  assert.equal(skWin.Jarvis.unibody.rects().length, 0, 'summon toggle hides 3D character completely');
  skWin.Jarvis.unibody.summon('toggle');
  assert.equal(skWin.Jarvis.unibody.rects().length, 1, 'second summon toggle brings 3D character back immediately');

  // Permission / Allow dialogs, Screen-1 click-lockup recovery & Marvin Live-HUD alignment
  {
    const ahSrc = read('../../../jarvis/agent-home.js');
    const agentPanelJs = read('../../../jarvis/agent-panel.js');
    const ubMdJs = read('../../../jarvis/unibody-markdown.js');
    const ubCss = read('../../../jarvis/unibody.css');
    const wallSrc = read('../../../jarvis/live-wallpaper.html');
    const mainRs = read('../../../tauri/src-tauri/src/main.rs');
    assert.match(ahSrc, /\.ah-col\s*\{[^}]*z-index:\s*470\b/, 'agent-home panel renders above unibody overlays so Allow buttons are never occluded');
    assert.match(ahSrc, /\.ah-ask\.open\s*\{[^}]*pointer-events:\s*auto\b/, 'opened agent-home Allow prompt accepts pointer events');
    assert.match(ahSrc, /R\.homeWaiting\s*=/, 'agent-home exposes homeWaiting so Marvin yields while approval is pending');
    assert.match(menuJs, /nicht\\s\+erlauben[\s\S]*erlauben/i, 'unibody-menu styles and resolves German Erlauben / Nicht erlauben choices');
    assert.match(menuJs, /wantsTyping\s*=/, 'unibody-menu requests focus even while overlay is WS_EX_NOACTIVATE');
    assert.match(sidekickJs, /homeBusy\s*=\s*!!\(globalThis\.Jarvis\?\.homeWaiting/, 'unibody-sidekick pauses cursor follow while agent-home awaits approval');
    assert.match(hostJs, /!lmb[\s\S]*panelClearDrag[\s\S]*inkClearDrag/, 'host.js clears stuck overlay drags immediately when OS LMB is released');
    assert.match(hostJs, /sharedUiHit\s*=\s*\(x,\s*y\)\s*=>[^\n]*inkHit/, 'sharedUiHit includes inkHit so drawn cards remain clickable in unibody mode');
    assert.match(agentPanelJs, /R\.panelClearDrag\s*=\s*drop/, 'agent-panel exposes panelClearDrag and clears drag on release/blur');
    assert.match(ubMdJs, /prefix-antwort\.md|`\$\{prefix\}-antwort\.md`/, 'unibody-markdown adapts downloaded filename to Marvin or Jarvis');
    assert.match(mainRs, /OVERLAY_HOT\.store\(false,\s*Ordering::Relaxed\)[\s\S]*set_ignore_cursor_events\(true\)[\s\S]*__jarvisPreMove/, 'main.rs resets OVERLAY_HOT and cursor passthrough before monitor transitions');
    assert.match(ubCss, /\.ub-pill-btn:not\(\.active\):not\(\.muted\)[\s\S]*\.ub-ask-btn\.danger/, 'Marvin CSS preserves active, muted, and danger button states');
    assert.match(sidekickMjs, /uiStyle:\s*coerceUiStyle[\s\S]*unibodyModel:\s*coerceUnibodyModel[\s\S]*unibodyFinish:\s*coerceUnibodyFinish/, 'pushWallpaperNow syncs uiStyle, unibodyModel, and unibodyFinish to live-wallpaper');
    assert.match(wallSrc, /html\[data-ui-style="unibody"\]\[data-unibody-model="marvin"\][\s\S]*\$\{coreBrand\} KERN/, 'live-wallpaper honors Marvin MK-II finishes and dynamic core branding');
    assert.match(wallSrc, /id="btn-hud-classic"[\s\S]*data-wf="toggle_mic"[\s\S]*● Classic[\s\S]*id="btn-hud-live"/, 'live-wallpaper HUD shows Classic button beside Live button');
    assert.match(menuJs, /onToggleClassic[\s\S]*classicBtn[\s\S]*'Classic'/, 'unibody quick menu places Classic pill right beside Live pill');
    assert.match(sidekickMjs, /m\.action === 'classic'[\s\S]*toggle_mic/, 'sidecar handles classic quick-menu action by switching to Classic + Piper mic');
  }
}

console.log('unibody & windows control tests: passed');
