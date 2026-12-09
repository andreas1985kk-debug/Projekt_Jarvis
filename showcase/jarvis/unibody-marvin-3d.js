// Offline Three.js 3D Marvin GPP-Chibi (exakt nach marvin_3d_sidekick_studio.html, ohne externe CDNs).
(() => {
  'use strict';
  const MOODS = { depressed: '#5ef2d6', standby: '#5ef2d6', listening: '#59b8ff', thinking: '#ffb84d', scanning: '#ffb84d', speaking: '#34d399', annoyed: '#ff4d5a', error: '#ff4d5a', floating: '#c084fc' };
  const TRIM_COLS = { depressed: '#38bdf8', standby: '#38bdf8', listening: '#ffb84d', thinking: '#38bdf8', scanning: '#38bdf8', speaking: '#c084fc', annoyed: '#fbbf24', error: '#fbbf24', floating: '#5ef2d6' };
  const FIN = { titanium: [0xf0f2f5, 0.22, 0.04, 0x0b0c10, 0.85, 0x1d2028], spaceblack: [0x353b47, 0.32, 0.34, 0xedf2f7, 0.28, 0xd8e0eb], crimson: [0xb91c1c, 0.24, 0.28, 0x111319, 0.72, 0xe5e7eb], silver: [0xc4cdd8, 0.24, 0.94, 0x1e2430, 0.62, 0x8b98a9], gold: [0xf2c14e, 0.22, 0.94, 0x1c170c, 0.68, 0xb58524] };
  const ALIAS = { standby: 'depressed', scanning: 'thinking', error: 'annoyed' };
  const SCENES = {
    hud: ['#0b0e14', 0.045, '#ffffff', 1.35, '#88b4ff', 0.55, null, 0.65, '#121620'],
    studio: ['#dbe2ec', 0.03, '#ffffff', 1.55, '#e2e8f0', 0.85, '#ffffff', 0.5, '#cbd5e1'],
    bridge: ['#1c1712', 0.04, '#ffe4c4', 1.5, '#d4a373', 0.65, '#ffcf87', 0.8, '#262019'],
    transparent: [null, 0, '#ffffff', 1.4, '#a8c5ff', 0.6, '#ffffff', 0.55, null],
  };

  function mountMarvin3D(container, opts = {}) {
    const THREE = globalThis.THREE;
    if (!THREE || !container) return null;
    const isStudio = !!opts.studioFloor, scene = new THREE.Scene();
    let w = container.clientWidth || opts.width || 320, h = container.clientHeight || opts.height || 240;
    const camera = new THREE.PerspectiveCamera(36, w / h, 0.1, 100);
    let renderer;
    try { renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: isStudio, powerPreference: 'high-performance' }); } catch { return null; }
    renderer.setSize(w, h); renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.08;
    if (isStudio) { renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; }
    const envRT = globalThis.Jarvis?.unibodyFace?.createStudioEnv?.(THREE, renderer) || null;
    if (envRT) scene.environment = envRT.texture;
    container.replaceChildren(renderer.domElement);

    const baseR = opts.distance || (isStudio ? 4.5 : 4.25);
    const orb = { target: new THREE.Vector3(0, 1.05, 0), baseR, r: baseR, tr: baseR, th: isStudio ? 0.14 : 0, tth: isStudio ? 0.14 : 0, phi: isStudio ? 1.42 : 1.48, tphi: isStudio ? 1.42 : 1.48, drag: false, px: 0, py: 0, dx: 0, dy: 0 };
    const fitOrb = () => { const a = w / Math.max(1, h); return orb.r / Math.max(0.74, Math.min(1, a)); };
    const updateCam = (k) => {
      orb.th += (orb.tth - orb.th) * k; orb.phi += (orb.tphi - orb.phi) * k; orb.r += (orb.tr - orb.r) * k;
      const rr = fitOrb(), sp = Math.sin(orb.phi);
      camera.position.set(orb.target.x + rr * sp * Math.sin(orb.th), orb.target.y + rr * Math.cos(orb.phi), orb.target.z + rr * sp * Math.cos(orb.th));
      camera.lookAt(orb.target);
    };
    const geos = [], mats = [], tr = (g) => { geos.push(g); return g; };
    const mk = (p, g, m, pos, rot, sc) => { const x = new THREE.Mesh(g, m); if (pos) x.position.set(...pos); if (rot) x.rotation.set(...rot); if (sc) x.scale.set(...sc); p.add(x); return x; };
    const cap = (r, l, m) => { const g = new THREE.Group(); mk(g, tr(new THREE.CylinderGeometry(r, r, l, 20)), m); mk(g, tr(new THREE.SphereGeometry(r, 20, 14)), m, [0, l / 2, 0]); mk(g, tr(new THREE.SphereGeometry(r, 20, 14)), m, [0, -l / 2, 0]); return g; };

    scene.add(new THREE.HemisphereLight(0xe4eeff, 0x161b26, 0.72));
    const keyL = new THREE.DirectionalLight(0xffffff, 1.35); keyL.position.set(3.4, 5.5, 4.5);
    if (isStudio) { keyL.castShadow = true; keyL.shadow.mapSize.set(2048, 2048); Object.assign(keyL.shadow.camera, { near: 1, far: 16, left: -3, right: 3, top: 3.5, bottom: -1.5 }); keyL.shadow.bias = -0.0006; }
    scene.add(keyL);
    const fillL = new THREE.DirectionalLight(0x88b4ff, 0.55); fillL.position.set(-4, 2.8, 3); scene.add(fillL);
    const rimL = new THREE.DirectionalLight(0x5ef2d6, 0.65); rimL.position.set(-1.5, 4.2, -4.5); scene.add(rimL);

    const floorG = new THREE.Group(), discMat = new THREE.MeshStandardMaterial({ color: 0x121620, roughness: 0.48, metalness: 0.2 });
    if (isStudio) {
      scene.add(floorG); mats.push(discMat);
      const sp = mk(floorG, tr(new THREE.CircleGeometry(6.5, 64)), new THREE.ShadowMaterial({ opacity: 0.42 }), null, [-Math.PI / 2, 0, 0]); sp.receiveShadow = true; mats.push(sp.material);
      const sd = mk(floorG, tr(new THREE.CylinderGeometry(2.8, 2.9, 0.04, 64)), discMat, [0, -0.022, 0]); sd.receiveShadow = true;
      const gr = new THREE.GridHelper(12, 24, 0x263042, 0x161b26); gr.position.y = -0.015; floorG.add(gr); geos.push(gr.geometry); mats.push(gr.material);
    }

    const whiteCeramic = new THREE.MeshPhysicalMaterial({ color: 0xf0f2f5, roughness: 0.22, metalness: 0.04, clearcoat: 0.72, clearcoatRoughness: 0.18 });
    const matteBlack = new THREE.MeshStandardMaterial({ color: 0x0b0c10, roughness: 0.85, metalness: 0.12 });
    const darkMetal = new THREE.MeshStandardMaterial({ color: 0x1d2028, roughness: 0.42, metalness: 0.58 });
    const ledMat = new THREE.MeshStandardMaterial({ color: 0x5ef2d6, emissive: 0x5ef2d6, emissiveIntensity: 1.9, roughness: 0.2 });
    const trimMat = new THREE.MeshStandardMaterial({ color: 0x0b0c10, emissive: 0x5ef2d6, emissiveIntensity: 0.04, roughness: 0.42, metalness: 0.28 });
    const towelCanvas = globalThis.Jarvis?.unibodyFace?.createMarvinTowelCanvas?.() || document.createElement('canvas');
    const towelTex = new THREE.CanvasTexture(towelCanvas);
    const towelMat = new THREE.MeshStandardMaterial({ map: towelTex, roughness: 0.92, metalness: 0, side: THREE.DoubleSide });
    const eyeCanvas = document.createElement('canvas'); eyeCanvas.width = 1024; eyeCanvas.height = 512;
    const eyeTex = new THREE.CanvasTexture(eyeCanvas);
    eyeTex.minFilter = THREE.LinearMipmapLinearFilter; eyeTex.magFilter = THREE.LinearFilter;
    eyeTex.anisotropy = Math.min(8, renderer.capabilities?.getMaxAnisotropy?.() || 4);
    eyeTex.colorSpace = THREE.SRGBColorSpace || eyeTex.colorSpace;
    const eyeMat = new THREE.MeshBasicMaterial({ map: eyeTex, transparent: true, alphaTest: 0, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    const wireMats = [whiteCeramic, matteBlack, darkMetal, ledMat, trimMat, towelMat];
    mats.push(...wireMats, eyeMat);

    const root = new THREE.Group(), bodyG = new THREE.Group(), pelvisG = new THREE.Group(), chestG = new THREE.Group(), headG = new THREE.Group();
    scene.add(root); root.add(bodyG, headG); bodyG.add(pelvisG); pelvisG.position.set(0, 0.36, 0); pelvisG.add(chestG); chestG.position.set(0, 0.25, 0);
    mk(pelvisG, tr(new THREE.SphereGeometry(0.32, 32, 24)), whiteCeramic, null, null, [1.06, 0.78, 0.94]);
    mk(pelvisG, tr(new THREE.BoxGeometry(0.11, 0.024, 0.03)), ledMat, [0, 0.08, 0.295]);
    mk(pelvisG, tr(new THREE.TorusGeometry(0.245, 0.038, 14, 32)), matteBlack, [0, 0.18, 0], [Math.PI / 2, 0, 0]);
    mk(chestG, tr(new THREE.SphereGeometry(0.3, 32, 24)), whiteCeramic, [0, 0.07, 0], null, [1.04, 0.72, 0.88]);
    for (let i = 0; i < 2; i++) mk(chestG, tr(new THREE.TorusGeometry(0.17, 0.032, 12, 28)), matteBlack, [0, 0.25 + i * 0.045, 0.01], [Math.PI / 2, 0, 0]);

    const legs = [-1, 1].map((s) => {
      const lg = new THREE.Group(); lg.position.set(s * 0.165, -0.13, 0); pelvisG.add(lg);
      mk(lg, tr(new THREE.TorusGeometry(0.115, 0.034, 14, 28)), matteBlack, [-s * 0.015, 0.04, 0], [Math.PI / 2, s * 0.28, 0]);
      mk(lg, tr(new THREE.CylinderGeometry(0.105, 0.115, 0.13, 22)), whiteCeramic, [0, -0.055, 0]);
      const ak = new THREE.Group(); ak.position.set(0, -0.12, 0); lg.add(ak); lg.userData.ankle = ak;
      mk(ak, tr(new THREE.TorusGeometry(0.116, 0.022, 12, 24)), matteBlack, [0, 0, 0], [Math.PI / 2, 0, 0]);
      mk(ak, tr(new THREE.SphereGeometry(0.145, 24, 18, 0, Math.PI * 2, 0, Math.PI * 0.54)), whiteCeramic, [0, -0.08, 0.045], null, [0.95, 0.82, 1.32]);
      mk(ak, tr(new THREE.CylinderGeometry(0.14, 0.145, 0.038, 24)), matteBlack, [0, -0.095, 0.045], null, [0.96, 1, 1.31]);
      return lg;
    });

    let towelPivot = null;
    const arms = [-1, 1].map((s) => {
      const ag = new THREE.Group(); ag.position.set(s * 0.31, 0.12, 0.02); ag.rotation.z = s * 0.22; chestG.add(ag);
      mk(ag, tr(new THREE.TorusGeometry(0.105, 0.032, 12, 24)), matteBlack, [-s * 0.03, 0, 0], [0, Math.PI / 2, 0]);
      const ua = cap(0.078, 0.09, whiteCeramic); ua.position.y = -0.075; ag.add(ua);
      const elb = new THREE.Group(); elb.position.set(0, -0.15, 0); ag.add(elb); ag.userData.elbow = elb;
      mk(elb, tr(new THREE.SphereGeometry(0.072, 18, 14)), matteBlack);
      mk(elb, tr(new THREE.CylinderGeometry(0.082, 0.07, 0.14, 20)), whiteCeramic, [0, -0.08, 0]);
      mk(elb, tr(new THREE.TorusGeometry(0.068, 0.018, 10, 20)), matteBlack, [0, -0.155, 0], [Math.PI / 2, 0, 0]);
      const hg = new THREE.Group(); hg.position.set(0, -0.21, 0); elb.add(hg);
      mk(hg, tr(new THREE.BoxGeometry(0.095, 0.105, 0.105)), darkMetal);
      for (let f = 0; f < 4; f++) { const fg = cap(0.015, 0.055, darkMetal); fg.position.set(s * 0.022, -0.072, -0.036 + f * 0.024); fg.rotation.z = -s * 0.22; hg.add(fg); }
      const tb = cap(0.017, 0.042, darkMetal); tb.position.set(-s * 0.032, -0.03, 0.055); tb.rotation.set(0.5, 0, s * 0.42); hg.add(tb);
      if (s === 1) {
        towelPivot = new THREE.Group(); towelPivot.position.set(0.04, -0.055, 0.04); hg.add(towelPivot);
        const tg = tr(new THREE.PlaneGeometry(0.28, 0.44, 14, 16)), ps = tg.attributes.position;
        for (let i = 0; i < ps.count; i++) { const x = ps.getX(i), ny = (0.22 - ps.getY(i)) / 0.44; ps.setX(i, x * (0.28 + ny * 0.96)); ps.setZ(i, Math.sin(x * 24 + ny * 2.5) * (0.022 + ny * 0.03) + ny * ny * 0.04); }
        tg.computeVertexNormals(); tg.translate(0, -0.2, 0); mk(towelPivot, tg, towelMat);
      }
      return ag;
    });

    const R = 0.88;
    mk(headG, tr(new THREE.SphereGeometry(R, 56, 44)), whiteCeramic);
    mk(headG, tr(new THREE.TorusGeometry(R * 0.996, 0.016, 14, 72)), trimMat, [0, -R * 0.025, 0], [Math.PI / 2, 0, 0]);
    for (const s of [-1, 1]) {
      const eg = new THREE.Group(); eg.position.set(s * R * 0.945, -0.02, 0); eg.rotation.y = s * Math.PI / 2; headG.add(eg);
      mk(eg, tr(new THREE.TorusGeometry(0.32, 0.024, 16, 44)), trimMat);
      mk(eg, tr(new THREE.CylinderGeometry(0.31, 0.31, 0.04, 36)), matteBlack, [0, 0, -0.018], [Math.PI / 2, 0, 0]);
      mk(eg, tr(new THREE.SphereGeometry(0.3, 28, 18, 0, Math.PI * 2, 0, Math.PI * 0.34)), whiteCeramic, [0, 0, -0.21], [Math.PI / 2, 0, 0]);
    }
    const eyeMesh = mk(headG, tr(new THREE.SphereGeometry(R * 1.022, 56, 32, Math.PI / 2 - 0.575, 1.15, Math.PI / 2 + 0.02, 0.44)), eyeMat);
    eyeMesh.renderOrder = 2;
    const eyeLight = new THREE.PointLight(0x5ef2d6, 0.14, 2.2); eyeLight.position.set(0, -0.14, R + 0.45); headG.add(eyeLight);
    const jetpack = globalThis.Jarvis?.unibodyFace?.createMarvinJetpack?.(THREE, chestG, darkMetal, trimMat, geos, mats) || null;
    if (isStudio) root.traverse((c) => { if (c.isMesh && c !== eyeMesh) c.castShadow = c.receiveShadow = true; });

    const st = { mode: ALIAS[opts.state] || opts.state || 'depressed', ratio: 74, col: '#5ef2d6', autoCol: opts.autoColor !== false, preset: opts.scenePreset || 'hud', track: opts.tracking !== false, spin: opts.autoSpin === true, muted: false, gx: 0, gy: 0, vx: 0, vy: 0, wa: 0, wp: 0, yaw: 0, sigh: false, sp: 0, disposed: false, paused: false, raf: 0, last: 0, t: 0 };
    const applyRatio = (p) => { st.ratio = p; const bs = (R * 2 * ((100 - p) / p)) / 0.9; bodyG.scale.set(0.82 + bs * 0.25, bs, 0.82 + bs * 0.25); const nt = 0.87 * bs; headG.position.set(0, nt + R * 0.84, 0.02); st.baseTargetY = (nt + R * 1.65) * 0.52; orb.target.y = st.baseTargetY; updateCam(1); };
    const applyColor = (hex) => { st.col = hex; ledMat.color.set(hex); ledMat.emissive.set(hex); trimMat.emissive.set(TRIM_COLS[st.mode] || '#38bdf8'); eyeLight.color.set(hex); if (st.preset === 'hud') rimL.color.set(hex); };
    const applyScene = (pr) => {
      st.preset = pr; const cfg = SCENES[pr] || SCENES.hud; floorG.visible = pr !== 'transparent';
      scene.background = cfg[0] ? new THREE.Color(cfg[0]) : null; scene.fog = cfg[1] ? new THREE.FogExp2(cfg[0], cfg[1]) : null;
      keyL.color.set(cfg[2]); keyL.intensity = cfg[3]; fillL.color.set(cfg[4]); fillL.intensity = cfg[5];
      rimL.color.set(cfg[6] || st.col); rimL.intensity = cfg[7]; if (cfg[8]) discMat.color.set(cfg[8]);
    };
    const triggerSigh = () => { st.sigh = true; st.sp = 0; opts.onSigh?.(); };
    const applyFinish = (f) => { const c = FIN[f] || FIN.titanium, met = f === 'silver' || f === 'gold'; whiteCeramic.color.setHex(c[0]); whiteCeramic.roughness = c[1]; whiteCeramic.metalness = c[2]; whiteCeramic.envMapIntensity = met ? 1.12 : 0.72; whiteCeramic.clearcoat = met ? 0.08 : 0.72; matteBlack.color.setHex(c[3]); matteBlack.roughness = c[4]; darkMetal.color.setHex(c[5]); darkMetal.envMapIntensity = met ? 1.05 : 0.75; };
    applyRatio(74); applyFinish(opts.finish); if (isStudio) applyScene(st.preset);

    const ray = new THREE.Raycaster(), dom = renderer.domElement;
    const onDown = (e) => { if (!opts.orbit && opts.dragRotate === false) return; orb.drag = true; orb.px = orb.dx = e.clientX; orb.py = orb.dy = e.clientY; st.spin = false; };
    const onUp = (e) => {
      if (!orb.drag) return; orb.drag = false;
      if (isStudio && Math.hypot(e.clientX - orb.dx, e.clientY - orb.dy) < 6) {
        const r = dom.getBoundingClientRect(); ray.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1), camera);
        if (ray.intersectObject(root, true).length > 0) triggerSigh();
      }
    };
    const onMove = (e) => { if (!orb.drag || st.disposed) return; if ((e.buttons & 1) === 0) return onUp(e); orb.tth -= (e.clientX - orb.px) * 0.0085; orb.tphi = Math.max(0.35, Math.min(Math.PI * 0.56, orb.tphi - (e.clientY - orb.py) * 0.0075)); orb.px = e.clientX; orb.py = e.clientY; };
    const onWheel = (e) => { e.preventDefault(); orb.tr = Math.max(2.3, Math.min(9.0, orb.tr + e.deltaY * 0.0035)); };
    dom.addEventListener('pointerdown', onDown); addEventListener('pointermove', onMove); addEventListener('pointerup', onUp); addEventListener('pointercancel', onUp); addEventListener('blur', onUp);
    if (isStudio) dom.addEventListener('wheel', onWheel, { passive: false });

    function step(tMs, dt) {
      if (st.disposed || st.paused) return; st.t += dt;
      st.voiceLevel = st.mode === 'speaking' ? (globalThis.Jarvis?.voiceOut?.level?.() || 0.3) : 0;
      trimMat.emissive.set(st.muted ? '#fbbf24' : (TRIM_COLS[st.mode] || '#38bdf8'));
      trimMat.color.setHex(0x161922).lerp(trimMat.emissive, 0.45);
      trimMat.emissiveIntensity = st.mode === 'depressed' ? 0.52 + 0.24 * Math.sin(st.t * 1.9) : st.mode === 'thinking' ? 0.95 + 0.55 * Math.sin(st.t * 6.5) : st.mode === 'listening' ? 0.8 + 0.45 * Math.sin(st.t * 4.5) : st.mode === 'speaking' ? 0.7 + st.voiceLevel * 1.3 : 1.0 + 0.55 * Math.sin(st.t * 7.5);
      const uf = globalThis.Jarvis?.unibodyFace;
      uf?.animateMarvin?.({ root, chestG, headG, legs, arms, towelPivot, jetpack }, st, dt);
      uf?.drawMarvinEyes?.(eyeCanvas, { mode: st.muted && st.mode === 'depressed' ? 'annoyed' : st.mode, color: st.muted && st.mode === 'depressed' ? MOODS.error : st.col, t: st.t, sigh: st.sigh || !!st.clearThroat, sighProgress: st.sigh ? st.sp : (st.cp || 0) });
      eyeTex.needsUpdate = true;
      if (st.spin && !orb.drag) orb.tth = Math.sin((tMs || 0) * 0.00055) * 0.32 + 0.14;
      if (!orb.drag && !isStudio) { orb.tr = st.jpPhase ? orb.baseR + 1.45 : orb.baseR; orb.target.y = st.jpPhase ? (st.baseTargetY || 1.05) + 0.06 : (st.baseTargetY || 1.05); }
      updateCam(st.jpPhase ? 0.24 : 0.12); renderer.render(scene, camera);
    }
    const loop = (now) => { if (st.disposed) return; st.raf = requestAnimationFrame(loop); if (st.paused) return; const t = now || performance.now(); step(t, Math.min(0.05, (t - (st.last || t)) / 1000)); st.last = t; };
    if (!opts.externalLoop) st.raf = requestAnimationFrame(loop);

    return {
      setFinish: applyFinish, setDisplayText: () => {}, triggerSigh,
      setState: (s) => { const m = ALIAS[s] || (MOODS[s] ? s : 'depressed'); st.mode = m; if (st.autoCol && MOODS[m]) applyColor(MOODS[m]); },
      setMuted: (m) => { st.muted = !!m; },
      setGaze: (nx, ny) => { st.gx = Math.max(-1, Math.min(1, Number(nx) || 0)); st.gy = Math.max(-1, Math.min(1, Number(ny) || 0)); },
      setMotion: (vx, vy, jpPhase = null, jpAmt = 0) => { st.vx = Number(vx) || 0; st.vy = Number(vy) || 0; st.jpPhase = jpPhase; st.jpAmt = jpAmt; },
      setHeadRatio: (p) => applyRatio(Math.max(60, Math.min(80, Number(p) || 74))),
      setEyeColor: (hex, auto) => { if (typeof auto === 'boolean') st.autoCol = auto; applyColor(hex || (MOODS[st.mode] || '#5ef2d6')); },
      setScenePreset: (pr) => isStudio && applyScene(pr), setTracking: (on) => { st.track = !!on; }, setTowel: (on) => { if (towelPivot) towelPivot.visible = !!on; }, setWireframe: (on) => wireMats.forEach((m) => { m.wireframe = !!on; }),
      setAutoSpin: (on) => { st.spin = !!on; }, setPaused: (p) => { st.paused = !!p; },
      resetCamera: () => { orb.tth = isStudio ? 0.14 : 0; orb.tphi = isStudio ? 1.42 : 1.48; orb.tr = orb.baseR; },
      snapshot: () => { renderer.render(scene, camera); return dom.toDataURL('image/png'); }, tick: (tMs, dt) => step(tMs, dt),
      resize: () => { if (st.disposed || !container.isConnected) return; const cw = container.clientWidth || w, ch = container.clientHeight || h; if (cw && ch) { w = cw; h = ch; camera.aspect = cw / ch; updateCam(1); renderer.setSize(cw, ch); } },
      dispose: () => {
        st.disposed = true; cancelAnimationFrame(st.raf); dom.removeEventListener('pointerdown', onDown); if (isStudio) dom.removeEventListener('wheel', onWheel);
        for (const ev of ['pointermove', 'pointerup', 'pointercancel', 'blur']) removeEventListener(ev, ev === 'pointermove' ? onMove : onUp);
        renderer.dispose(); envRT?.dispose?.(); towelTex.dispose(); eyeTex.dispose(); for (const g of geos) g.dispose(); for (const m of mats) m.dispose();
      },
    };
  }
  (globalThis.Jarvis ??= {}).unibodyMarvin3d = { mount: mountMarvin3D };
})();
