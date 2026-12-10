// Offline Three.js 3D Unibody Head (Pure Animated OLED Face + Cursor Tracking, No Torso/Arms)
// Shared by Desktop Sidekick, Panel Appearance preview, and 3D Hardware Studio.
(() => {
  'use strict';

  function roundedRectShape(THREE, w, h, r) {
    const s = new THREE.Shape();
    const x = -w / 2, y = -h / 2;
    s.moveTo(x + r, y);
    s.lineTo(x + w - r, y);
    s.quadraticCurveTo(x + w, y, x + w, y + r);
    s.lineTo(x + w, y + h - r);
    s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    s.lineTo(x + r, y + h);
    s.quadraticCurveTo(x, y + h, x, y + h - r);
    s.lineTo(x, y + r);
    s.quadraticCurveTo(x, y, x + r, y);
    return s;
  }

  const STATE_HEX = {
    standby: 0x5ac8fa,
    listening: 0x34d399,
    thinking: 0x38bdf8,
    speaking: 0xa78bfa,
    scanning: 0xfbbf24,
    error: 0xfb7185,
  };

  function mountHead3D(container, opts = {}) {
    const THREE = globalThis.THREE;
    if (!THREE || !container) return null;

    const scene = new THREE.Scene();
    const w = container.clientWidth || opts.width || 320;
    const h = container.clientHeight || opts.height || 224;
    const camera = new THREE.PerspectiveCamera(34, w / h, 0.1, 100);
    camera.position.set(0, 0.02, opts.distance || 5.15);

    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    } catch {
      return null;
    }
    renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    renderer.setSize(w, h);
    container.replaceChildren(renderer.domElement);

    let controls = null;
    if (opts.orbit && globalThis.JarvisOrbitControls) {
      controls = new globalThis.JarvisOrbitControls(camera, renderer.domElement);
      controls.enableDamping = true;
      controls.dampingFactor = 0.06;
    }

    scene.add(new THREE.HemisphereLight(0xeef4ff, 0x0b0f17, 1.05));
    const envRT = globalThis.Jarvis?.unibodyFace?.createStudioEnv?.(THREE, renderer) || null;
    if (envRT) scene.environment = envRT.texture;
    const key = new THREE.DirectionalLight(0xffffff, 1.9);
    key.position.set(3.4, 4.8, 6.2);
    scene.add(key);
    const rim = new THREE.DirectionalLight(0x5ac8fa, 1.4);
    rim.position.set(-4.6, 1.8, -4.2);
    scene.add(rim);

    const rig = new THREE.Group();
    scene.add(rig);

    const bodyMat = new THREE.MeshStandardMaterial({ color: 0x22262e, metalness: 0.42, roughness: 0.28 });
    const trimMat = new THREE.MeshStandardMaterial({ color: 0x101319, metalness: 0.7, roughness: 0.32 });
    const glassMat = new THREE.MeshStandardMaterial({ color: 0x05070c, metalness: 0.25, roughness: 0.08 });
    const accentMat = new THREE.MeshStandardMaterial({ color: STATE_HEX.standby, emissive: STATE_HEX.standby, emissiveIntensity: 1.4, roughness: 0.2 });

    const disposables = [];
    const trackGeo = (g) => { disposables.push(g); return g; };

    // Pure Head Group (centered so antenna + ears + tilt/bob keep ample clearance on all 4 edges)
    const headGroup = new THREE.Group();
    headGroup.position.set(0, -0.09, 0);
    rig.add(headGroup);

    const headGeo = trackGeo(new THREE.ExtrudeGeometry(roundedRectShape(THREE, 2.04, 1.4, 0.44), {
      depth: 0.7, bevelEnabled: true, bevelThickness: 0.17, bevelSize: 0.15, bevelSegments: 5, curveSegments: 10,
    }));
    headGeo.center();
    headGroup.add(new THREE.Mesh(headGeo, bodyMat));

    const visorBezelGeo = trackGeo(new THREE.ExtrudeGeometry(roundedRectShape(THREE, 1.82, 1.18, 0.28), {
      depth: 0.14, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.03, bevelSegments: 3, curveSegments: 10,
    }));
    visorBezelGeo.center();
    const visorBezel = new THREE.Mesh(visorBezelGeo, glassMat);
    visorBezel.position.z = 0.45;
    headGroup.add(visorBezel);

    const visorCanvas = document.createElement('canvas');
    visorCanvas.width = 400;
    visorCanvas.height = 256;
    const face = globalThis.Jarvis?.unibodyFace?.create(visorCanvas);
    const visorTex = new THREE.CanvasTexture(visorCanvas);
    visorTex.colorSpace = THREE.SRGBColorSpace || visorTex.colorSpace;
    visorTex.generateMipmaps = false;
    visorTex.minFilter = THREE.LinearFilter;
    visorTex.magFilter = THREE.LinearFilter;
    const visorScreenMat = new THREE.MeshBasicMaterial({ map: visorTex });
    const visorMesh = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(1.7, 1.08)), visorScreenMat);
    visorMesh.position.z = 0.556;
    headGroup.add(visorMesh);

    // Side Audio Pods + LED Rings
    const earGeo = trackGeo(new THREE.CylinderGeometry(0.24, 0.24, 0.17, 22));
    earGeo.rotateZ(Math.PI / 2);
    const earRingGeo = trackGeo(new THREE.TorusGeometry(0.16, 0.03, 10, 26));
    earRingGeo.rotateY(Math.PI / 2);
    for (const dir of [-1, 1]) {
      const ear = new THREE.Mesh(earGeo, trimMat);
      ear.position.set(dir * 1.19, 0, 0);
      headGroup.add(ear);
      const earRing = new THREE.Mesh(earRingGeo, accentMat);
      earRing.position.set(dir * 1.28, 0, 0);
      headGroup.add(earRing);
    }

    // Compact Top Sensor Antenna (proportioned to fit inside viewport even while tilting)
    const stemGeo = trackGeo(new THREE.CylinderGeometry(0.032, 0.05, 0.14, 12));
    const stem = new THREE.Mesh(stemGeo, trimMat);
    stem.position.set(0, 0.84, -0.02);
    headGroup.add(stem);
    const orbGeo = trackGeo(new THREE.SphereGeometry(0.085, 16, 14));
    const orb = new THREE.Mesh(orbGeo, accentMat);
    orb.position.set(0, 0.95, -0.02);
    headGroup.add(orb);

    let dragX = null, dragY = null;
    let autoSpin = opts.autoSpin !== false;
    const extLoop = !!opts.externalLoop;
    let disposed = false, paused = false, raf = 0, last = 0, texAcc = 0.05;
    let stateNow = opts.state || 'standby', gazeX = 0, gazeY = 0;

    const onPointerDown = (e) => {
      if (!controls && opts.dragRotate !== false) { dragX = e.clientX; dragY = e.clientY; autoSpin = false; }
    };
    const onPointerMove = (e) => {
      if (dragX == null || disposed) return;
      rig.rotation.y += (e.clientX - dragX) * 0.012;
      rig.rotation.x = Math.max(-0.35, Math.min(0.35, rig.rotation.x + (e.clientY - dragY) * 0.008));
      dragX = e.clientX; dragY = e.clientY;
    };
    const onPointerUp = () => { dragX = null; dragY = null; };
    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    addEventListener('pointermove', onPointerMove);
    addEventListener('pointerup', onPointerUp);

    function setFinish(finish) {
      const titan = finish === 'titanium', crimson = finish === 'crimson', silver = finish === 'silver', gold = finish === 'gold';
      bodyMat.color.setHex(titan ? 0xd8dee9 : crimson ? 0x991b1b : silver ? 0xc4cdd8 : gold ? 0xf2c14e : 0x22262e);
      bodyMat.roughness = silver ? 0.24 : gold ? 0.22 : titan ? 0.22 : crimson ? 0.24 : 0.28;
      bodyMat.metalness = silver ? 0.94 : gold ? 0.94 : titan ? 0.28 : crimson ? 0.38 : 0.45;
      bodyMat.envMapIntensity = (silver || gold) ? 1.12 : 0.72;
      trimMat.color.setHex(titan ? 0x475569 : crimson ? 0x1e293b : silver ? 0x8b98a9 : gold ? 0xb58524 : 0x101319);
    }

    function setState(st) {
      stateNow = STATE_HEX[st] ? st : 'standby';
      face?.setState(stateNow);
      texAcc = 1;
      const c = STATE_HEX[stateNow] || STATE_HEX.standby;
      accentMat.color.setHex(c);
      accentMat.emissive.setHex(c);
    }

    function setMuted(m) {
      face?.setMuted(m);
      texAcc = 1;
      const c = (m && stateNow === 'standby') ? STATE_HEX.error : (STATE_HEX[stateNow] || STATE_HEX.standby);
      accentMat.color.setHex(c);
      accentMat.emissive.setHex(c);
    }

    function setGaze(nx, ny) {
      gazeX = Math.max(-1, Math.min(1, Number(nx) || 0));
      gazeY = Math.max(-1, Math.min(1, Number(ny) || 0));
      face?.setGaze(gazeX, gazeY);
    }

    function resize() {
      if (disposed || !container.isConnected) return;
      const cw = container.clientWidth || w, ch = container.clientHeight || h;
      if (!cw || !ch) return;
      camera.aspect = cw / ch;
      camera.updateProjectionMatrix();
      renderer.setSize(cw, ch);
    }

    function renderStep(tMs, dt) {
      if (disposed || paused) return;
      texAcc += dt;
      if (texAcc >= 0.022) {
        face?.draw(texAcc);
        visorTex.needsUpdate = true;
        texAcc = 0;
      }

      const sec = tMs * 0.001;
      if (autoSpin) {
        rig.rotation.y = Math.sin(tMs * 0.00085) * 0.36;
        headGroup.rotation.z = Math.sin(sec * 1.4) * 0.035;
      } else if (dragX == null && !controls) {
        const nod = stateNow === 'speaking' ? Math.sin(sec * 7.5) * 0.04 : 0;
        const tilt = stateNow === 'thinking' ? 0.08 + Math.sin(sec * 1.8) * 0.025
          : stateNow === 'listening' ? -0.04 + Math.sin(sec * 2.1) * 0.02
          : Math.sin(sec * 1.35) * 0.03;
        const targetY = gazeX * 0.38 + Math.sin(sec * 0.9) * 0.035;
        const targetX = gazeY * 0.22 + nod + Math.cos(sec * 1.1) * 0.018;
        const kFast = 1 - Math.exp(-14 * dt), kTilt = 1 - Math.exp(-9 * dt);
        headGroup.rotation.y += (targetY * 0.66 - headGroup.rotation.y) * kFast;
        headGroup.rotation.x += (targetX * 0.7 - headGroup.rotation.x) * kFast;
        headGroup.rotation.z += (tilt - gazeX * 0.045 - headGroup.rotation.z) * kTilt;
        rig.rotation.y += (targetY * 0.28 - rig.rotation.y) * kTilt;
      }

      const bobAmp = stateNow === 'speaking' ? 0.036 : stateNow === 'listening' ? 0.03 : 0.022;
      rig.position.y = Math.sin(sec * 2.4) * bobAmp;
      orb.scale.setScalar(1 + (stateNow === 'listening' || stateNow === 'speaking' ? 0.16 : 0.07) * Math.sin(sec * 4.5));

      controls?.update();
      renderer.render(scene, camera);
    }

    function frame(now) {
      if (disposed) return;
      raf = requestAnimationFrame(frame);
      if (paused) return;
      const tMs = now || performance.now();
      const dt = Math.min(0.05, (tMs - (last || tMs)) / 1000);
      last = tMs;
      renderStep(tMs, dt);
    }

    if (opts.finish) setFinish(opts.finish);
    setState(stateNow);
    if (!extLoop) raf = requestAnimationFrame(frame);

    return {
      setFinish,
      setState,
      setMuted,
      setGaze,
      tick: (tMs, dt) => renderStep(tMs, dt),
      setDisplayText: () => {},
      setAutoSpin: (on) => { autoSpin = !!on; },
      setPaused: (p) => { paused = !!p; },
      resize,
      dispose: () => {
        disposed = true;
        cancelAnimationFrame(raf);
        renderer.domElement.removeEventListener('pointerdown', onPointerDown);
        removeEventListener('pointermove', onPointerMove);
        removeEventListener('pointerup', onPointerUp);
        controls?.dispose?.();
        envRT?.dispose?.();
        renderer.dispose();
        for (const g of disposables) g.dispose();
        bodyMat.dispose();
        trimMat.dispose();
        glassMat.dispose();
        accentMat.dispose();
        visorScreenMat.dispose();
        visorTex.dispose();
      },
    };
  }

  function mountUnibody3D(container, opts = {}) {
    if (opts.model === 'marvin' && globalThis.Jarvis?.unibodyMarvin3d?.mount) {
      return globalThis.Jarvis.unibodyMarvin3d.mount(container, opts);
    }
    return mountHead3D(container, opts);
  }

  (globalThis.Jarvis ??= {}).unibody3d = { mount: mountUnibody3D };
})();
