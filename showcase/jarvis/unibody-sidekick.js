// 3D Unibody Robot Desktop Sidekick: Single-VSync 60/120Hz Smooth Motion + Live Mouse-Tracking (Head / Marvin).
(() => {
  'use strict';
  const el = (tag, props, ...kids) => {
    const n = document.createElement(tag);
    for (const [k, v] of Object.entries(props || {})) k === 'className' || k === 'textContent' ? (n[k] = v) : n.setAttribute(k, String(v));
    for (const c of kids) if (c) n.append(c);
    return n;
  };
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const clip = (raw) => { const s = String(raw || '').replace(/[`*_#>\n]+/g, ' ').replace(/\s+/g, ' ').trim(); return s.length > 72 ? `${s.slice(0, 69)}…` : s; };

  let root = null, botEl = null, hitEl = null, bot3dEl = null, bot3d = null, fbFace = null, menu = null, md = null;
  let active = false, anchored = false, summoned = true, idleShow = true, hideBot = false, hovered = false, drag = null, moving = false, showReplyText = true, size = 78;
  let finish = 'spaceblack', modelVariant = 'marvin', streamBuf = '', mods = { ctrl: false, shift: false, lmb: false };
  let mx = innerWidth * 0.65, my = innerHeight * 0.45, smx = mx, smy = my, bx = mx + 26, by = my + 24;
  let lastTime = 0, raf = 0, clickTm = 0, lastTyping = null;
  let sendFn = () => {}, typingFn = () => {}, openExtFn = () => {}, actionExecFn = null;
  const metaState = { stateText: 'Bereit', live: false, voiceMode: 'classic', muted: false, music: true, replyText: true, modelName: '', multiEdition: true, assistantName: 'Marvin' };
  const botW = () => Math.round(size * 2.48), botH = () => Math.round(size * 1.86), botPad = () => Math.max(16, globalThis.Jarvis?.safe?.bottom || 52);
  const hitBox = () => { const w = botW(), h = botH(); return modelVariant === 'marvin' ? [bx + w * 0.23, by + h * 0.08, w * 0.54, h * 0.84] : [bx, by, w, h]; };
  const inHit = (x, y, pad = 0) => { const [hx, hy, hw, hh] = hitBox(); return x >= hx - pad && x <= hx + hw + pad && y >= hy - pad && y <= hy + hh + pad; };
  const applyPos = () => { if (botEl) botEl.style.transform = `translate3d(${bx.toFixed(2)}px, ${by.toFixed(2)}px, 0)`; };

  function mount3d() {
    bot3d?.dispose?.();
    bot3d = globalThis.Jarvis?.unibody3d?.mount?.(bot3dEl, { model: modelVariant, finish, state: 'standby', width: botW(), height: botH(), distance: modelVariant === 'marvin' ? 4.25 : 5.1, autoSpin: false, dragRotate: false, externalLoop: true });
    if (!bot3d && !fbFace) { const fb = el('canvas', { className: 'ub-oled-canvas' }); bot3dEl.append(fb); fbFace = globalThis.Jarvis.unibodyFace?.create(fb); }
    else if (bot3d) fbFace = null;
  }

  function ensureDom() {
    if (root) return;
    bot3dEl = el('div', { className: 'ub-bot-3d' });
    hitEl = el('div', { className: 'ub-hit', role: 'button', tabindex: '0', 'aria-label': 'Assistent markieren, verschieben oder ansprechen', title: 'Linksklick: Spruch · Doppelklick: Reden · Mittelklick: Markieren/Ziehen · Rechtsklick: Einstellungen' });
    botEl = el('div', { className: `ub-bot${modelVariant === 'marvin' ? ' is-marvin' : ''}` },
      el('div', { className: 'ub-anchor-ring' }), bot3dEl, hitEl, el('span', { className: 'ub-standby-badge', textContent: 'Standby' }));
    root = el('div', { className: 'unibody-root hidden' }, botEl);
    root.addEventListener('dragstart', (e) => e.preventDefault());
    document.body.append(root);
    mount3d();

    md = globalThis.Jarvis.unibodyMd?.create(root, { onSendFollowup: (t) => sendFn({ type: 'unibody_chat', text: t }), onOpenExternal: (u) => openExtFn(u) });
    menu = globalThis.Jarvis.unibodyMenu?.create(root, {
      onSendChat: (t) => sendFn({ type: 'unibody_chat', text: t }), onOpenMd: () => md?.show(bx, by, botW()),
      onToggleClassic: () => sendFn({ type: 'unibody_action', action: 'classic' }),
      onToggleLive: () => sendFn({ type: 'unibody_action', action: 'live' }), onToggleMute: () => sendFn({ type: 'menu', id: 'sound' }), onToggleMusic: () => sendFn({ type: 'unibody_action', action: 'music' }), onToggleReplyText: () => sendFn({ type: 'unibody_action', action: 'reply_text' }),
      onSwitchClassic: () => sendFn({ type: 'ui_style_set', style: 'classic' }),
      onAnswer: (id, text) => { sendFn({ type: 'answer', id, text }); syncLoop(); },
      onAction: (id) => (id === 'panel' ? sendFn({ type: 'menu', id: 'panel' }) : actionExecFn ? actionExecFn(id) : sendFn({ type: 'unibody_action', action: id })),
    });

    const clearDrag = () => { if (!drag) return; const d = drag; drag = null; if (d.moved) syncLoop(); return d; };
    hitEl.addEventListener('mouseenter', () => { hovered = true; }); hitEl.addEventListener('mouseleave', () => { hovered = false; });
    hitEl.addEventListener('pointerdown', (e) => { if (e.button === 1) { e.preventDefault(); drag = { sx: e.clientX, sy: e.clientY, bx0: bx, by0: by, moved: false }; } });
    addEventListener('pointermove', (e) => {
      if (!drag) return;
      if ((e.buttons & 4) === 0) return clearDrag();
      if (Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) <= 5) return;
      drag.moved = anchored = true; botEl.classList.add('anchored');
      bx = clamp(drag.bx0 + e.clientX - drag.sx, 12, innerWidth - botW() - 12); by = clamp(drag.by0 + e.clientY - drag.sy, 12, innerHeight - botH() - botPad());
      if (menu?.isOpen()) menu.positionBeside(bx, by, botW());
    });
    addEventListener('pointerup', (e) => { const d = clearDrag(); if (d && e.button === 1 && !d.moved) { anchored = !anchored; botEl.classList.toggle('anchored', anchored); if (!anchored) menu?.setVisible(false); syncLoop(); } }, true);
    addEventListener('mouseup', () => clearDrag(), true);
    addEventListener('pointercancel', clearDrag, true); addEventListener('blur', () => { hovered = false; clearDrag(); });
    hitEl.addEventListener('auxclick', (e) => { if (e.button === 1) { e.preventDefault(); e.stopPropagation(); } });
    hitEl.addEventListener('click', (e) => { if (e.button !== 0 || drag?.moved) return; e.stopPropagation(); clearTimeout(clickTm); clickTm = e.detail >= 2 ? 0 : setTimeout(() => { clickTm = 0; bot3d?.triggerSigh?.(); sendFn({ type: 'unibody_action', action: 'sigh' }); }, 230); });
    hitEl.addEventListener('contextmenu', (e) => { e.preventDefault(); e.stopPropagation(); if (!e.ctrlKey) sendFn({ type: 'menu', id: 'panel' }); });
    hitEl.addEventListener('dblclick', (e) => { if (e.button === 0) { clearTimeout(clickTm); clickTm = 0; e.stopPropagation(); sendFn({ type: 'unibody_action', action: 'talk' }); } });
    hitEl.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggleMenu(!menu?.isOpen()); } });
  }

  function targetOf(cx, cy) {
    const r = globalThis.Jarvis.unibodyFace?.resolveSidekickTarget?.(follow, cx, cy, bx, by, botW(), botH(), innerWidth, innerHeight, botPad(), modelVariant, size, globalThis.Jarvis?.safe);
    return r || { tx: clamp(cx + 26, 16, Math.max(16, innerWidth - botW() - 16)), ty: clamp(cy + 24, 16, Math.max(16, innerHeight - botH() - botPad())), evading: false };
  }
  const follow = {};

  function onMonitorMove(dx, dy, hold = false, meta = null) {
    if (!active) return;
    drag = null;
    if (hold) { moving = true; follow.vx = follow.vy = 0; follow.jp = null; if (botEl) botEl.style.visibility = 'hidden'; menu?.setVisible(false); return; }
    moving = false;
    if (meta && Number.isFinite(meta.cx) && Number.isFinite(meta.cy)) { mx = smx = clamp(meta.cx, 0, innerWidth); my = smy = clamp(meta.cy, 0, innerHeight); }
    else if (dx < -40 && mx > innerWidth * 0.6) { mx = smx = 24; }
    else if (dx > 40 && mx < innerWidth * 0.4) { mx = smx = Math.max(24, innerWidth - 24); }
    if (menu?.isAskOpen?.()) {
      bx = clamp(Number.isFinite(meta?.cx) ? meta.cx + 24 : bx, 12, Math.max(12, innerWidth - botW() - 12));
      by = clamp(Number.isFinite(meta?.cy) ? meta.cy - 20 : by, 12, Math.max(12, innerHeight - botH() - botPad()));
      follow.lx = follow.prevBx = bx; follow.ly = follow.prevBy = by; follow.vx = follow.vy = 0; follow.chasing = false;
      menu.positionBeside(bx, by, botW());
    } else if (summoned && (dx || dy || (meta && (meta.dirX || meta.dirY)))) {
      const p = globalThis.Jarvis.unibodyFace?.monitorEntryPos?.(bx, by, dx, dy, botW(), botH(), innerWidth, innerHeight, botPad(), meta);
      if (p) { bx = follow.lx = follow.prevBx = p.bx; by = follow.ly = follow.prevBy = p.by; follow.vx = follow.vy = 0; follow.chasing = true; follow.startJp = modelVariant === 'marvin'; }
    }
    applyPos(); if (botEl) botEl.style.visibility = ''; syncLoop();
  }

  function step(now) {
    raf = 0;
    if (!active || moving) return;
    const t = now || performance.now(), dt = Math.min(0.05, (t - (lastTime || t)) / 1000); lastTime = t;
    const w = botW(), h = botH(), kCur = 1 - Math.exp(-14 * dt), uf = globalThis.Jarvis.unibodyFace;
    smx += (mx - smx) * kCur; smy += (my - smy) * kCur;
    if (hovered && !inHit(mx, my, 6)) hovered = false;
    const homeBusy = !!(globalThis.Jarvis?.homeWaiting?.() || globalThis.Jarvis?.homeHit?.(smx, smy));
    const { tx, ty, evading } = targetOf(smx, smy), canMove = !anchored && summoned && !drag && !menu?.isOpen() && !md?.isOpen() && !homeBusy;
    const res = uf?.stepSidekickFollow?.(follow, bx, by, smx, smy, tx, ty, canMove, Math.max(220, Math.max(w, h) * 1.1), Math.hypot(smx - (bx + w / 2), smy - (by + h / 2)), dt, { iw: innerWidth, ih: innerHeight, evading, jpReady: modelVariant === 'marvin', kLag: -1.8, maxSp: 165 });
    if (res) { bx = clamp(res.bx, Math.min(12, bx), Math.max(innerWidth - w - 12, bx)); by = clamp(res.by, Math.min(8, by), Math.max(innerHeight - h - botPad(), by)); }
    if (drag) follow.vx = follow.vy = 0;
    applyPos(); if (menu?.hasVisible?.()) menu.positionBeside(bx, by, w);
    const gx = clamp((smx - (bx + w / 2)) / Math.max(110, innerWidth * 0.24), -1, 1), gy = clamp((smy - (by + h * 0.45)) / Math.max(110, innerHeight * 0.24), -1, 1);
    bot3d?.setGaze?.(gx, gy); bot3d?.setMotion?.(res?.vx || 0, res?.vy || 0, res?.jpPhase || null, res?.jpAmt || 0); bot3d?.tick?.(t, dt); fbFace?.setGaze(gx, gy); fbFace?.draw(dt);
    const foc = !!(menu?.wantsTyping?.() || menu?.hasFocus?.() || md?.hasFocus?.()); if (foc !== lastTyping) { lastTyping = foc; typingFn(foc); }
    raf = requestAnimationFrame(step);
  }

  function syncLoop() {
    ensureDom();
    const showRobot = active && summoned && !hideBot;
    const vis = showRobot || (active && !!(menu?.isOpen() || md?.isOpen()));
    root.classList.toggle('hidden', !vis);
    if (botEl) botEl.style.display = showRobot ? '' : 'none';
    root.style.setProperty('--ub-w', `${botW()}px`); root.style.setProperty('--ub-h', `${botH()}px`);
    bot3d?.setPaused?.(!showRobot); bot3d?.resize?.();
    document.getElementById('stage')?.classList.toggle('ub-stage-suppressed', active);
    if (active && !raf) raf = requestAnimationFrame(step);
  }

  function toggleMenu(on, atX, atY) {
    ensureDom();
    if (typeof atX === 'number' && typeof atY === 'number') { mx = smx = atX; my = smy = atY; const r = targetOf(atX, atY); bx = r.tx; by = r.ty; }
    anchored = !!on; summoned = true; botEl.classList.toggle('anchored', anchored);
    menu?.setVisible(anchored, bx, by, botW()); syncLoop(); return anchored;
  }

  function setState(next, label) { bot3d?.setState?.(next); fbFace?.setState(next); botEl?.classList.toggle('is-thinking', next === 'thinking'); botEl?.classList.toggle('is-live', next === 'listening' || next === 'speaking'); botEl?.classList.toggle('is-standby', next === 'standby' && /^Standby$/i.test(label || '')); metaState.stateText = label || next; menu?.setMeta(metaState); }
  const MAPS = { voice: { listening: ['listening', 'Hört zu…', true], processing: ['thinking', 'Verarbeitet…', false] }, live: { listening: ['listening', 'Live aktiv', true], thinking: ['thinking', 'Live denkt…', false], speaking: ['speaking', 'Live spricht…', false] } };
  const replyTitle = () => (modelVariant === 'marvin' ? 'Marvin Antwort' : 'Jarvis Antwort');
  function onHostEvent(ev) {
    if (!active || !ev) return;
    if (ev.type === 'start') { streamBuf = ''; summoned = true; setState('thinking', 'Denkt…'); }
    else if (ev.type === 'tool') setState('scanning', 'Steuert App…');
    else if (ev.type === 'text') {
      streamBuf += ev.text || ''; setState('speaking', 'Antwortet');
      menu?.setSummary(replyTitle(), streamBuf, showReplyText && !hideBot && !menu?.isOpen() && !md?.isOpen() && streamBuf.length > 24, bx, by, botW());
      if (md?.isOpen()) md.setContent(replyTitle(), streamBuf, false); return;
    } else if (ev.type === 'done' || ev.type === 'say') {
      const txt = ev.type === 'say' ? (ev.text || '') : streamBuf; setState('standby', ev.mood === 'sleepy' ? 'Standby' : 'Bereit');
      if (txt.trim()) { const isMd = !!md?.isOpen(); menu?.setSummary(replyTitle(), txt, showReplyText && !hideBot && !isMd && !menu?.isOpen(), bx, by, botW()); md?.setContent(replyTitle(), txt, isMd); }
      if (!idleShow && !menu?.isOpen() && !md?.isOpen()) summoned = false;
    } else if (ev.type === 'reply_text') { showReplyText = ev.on !== false; metaState.replyText = showReplyText; if (!showReplyText) menu?.setSummary(replyTitle(), streamBuf, false); menu?.setMeta(metaState); return; }
    else if (ev.type === 'ask') { summoned = true; ensureDom(); root.classList.remove('hidden'); bx = clamp(bx, 12, Math.max(12, innerWidth - botW() - 12)); by = clamp(by, 12, Math.max(12, innerHeight - botH() - botPad())); applyPos(); menu?.setAsk(ev.msg, (id, val) => sendFn({ type: 'answer', id, text: val }), bx, by, botW()); }
    else if (ev.type === 'cancel_ask') menu?.setAsk(null);
    else if (ev.type === 'error') { setState('error', 'Hinweis'); menu?.setSummary('Hinweis', clip(ev.message || 'Fehler'), true); }
    else if (ev.type === 'voice' || ev.type === 'live') {
      if (ev.type === 'live') metaState.live = !!ev.state && ev.state !== 'closed';
      const [st, lbl, show] = MAPS[ev.type][ev.state] || ['standby', 'Bereit', false]; if (show) summoned = true; setState(st, lbl);
    }
    syncLoop();
  }

  globalThis.Jarvis = globalThis.Jarvis || {};
  globalThis.Jarvis.unibody = {
    bind: ({ send, typing, openExternal, onActionExec } = {}) => { if (send) sendFn = send; if (typing) typingFn = typing; if (openExternal) openExtFn = openExternal; if (onActionExec) actionExecFn = onActionExec; },
    active: () => active,
    setConfig: (cfg = {}) => {
      active = cfg.style === 'unibody'; idleShow = cfg.idleShow !== false; hideBot = !!cfg.hideBot;
      if (!active) menu?.setVisible(false);
      else if (!menu?.isOpen() && !md?.isOpen()) summoned = idleShow && !hideBot;
      const nextModel = cfg.model === 'head' ? 'head' : 'marvin', modelChanged = nextModel !== modelVariant;
      modelVariant = nextModel;
      if (['spaceblack', 'titanium', 'crimson', 'silver', 'gold'].includes(cfg.finish)) finish = cfg.finish;
      if (Number.isFinite(Number(cfg.size))) size = clamp(Number(cfg.size), 56, 104);
      globalThis.Jarvis?.edition?.applyDocumentStyle?.(cfg.style, finish, modelVariant); globalThis.Jarvis?.ink?.refreshTheme?.(); ensureDom();
      if (modelChanged) { botEl?.classList.toggle('is-marvin', modelVariant === 'marvin'); mount3d(); }
      bot3d?.setFinish?.(finish); bot3d?.setMuted?.(!!cfg.muted); fbFace?.setMuted?.(!!cfg.muted);
      if (typeof cfg.replyText === 'boolean') showReplyText = cfg.replyText;
      if (!showReplyText) menu?.setSummary(replyTitle(), streamBuf, false);
      Object.assign(metaState, { live: !!cfg.live, voiceMode: cfg.voiceMode ?? metaState.voiceMode, muted: !!cfg.muted, music: cfg.music !== false, replyText: showReplyText, modelName: cfg.modelName ?? metaState.modelName, multiEdition: (cfg.availableStyles?.length ?? 2) > 1, assistantName: cfg.name ?? (modelVariant === 'marvin' ? 'Marvin' : 'J.A.R.V.I.S.') });
      botEl?.classList.toggle('is-muted', !!cfg.muted); menu?.setMeta(metaState); syncLoop();
    },
    setMods: (m = {}) => Object.assign(mods, m), clearDrag: () => { drag = null; }, ptr: (x, y) => { mx = x; my = y; },
    ptrHit: (x, y) => active && (!!drag || !!(menu?.hitTest(x, y) || md?.hitTest(x, y)) || (summoned && !hideBot && (anchored || (!mods.ctrl && !mods.shift && !follow.evading)) && inHit(x, y, 0))),
    rects: () => !active ? [] : [...(summoned && !hideBot ? [hitBox()] : []), ...(menu?.rects?.() ?? []), ...(md?.rects?.() ?? [])],
    ctrlRightClick: (x, y) => (active ? toggleMenu(!menu?.isOpen(), x, y) : false),
    summon: (show = true) => {
      const wasHidden = hideBot;
      if (show === 'toggle') { hideBot = !hideBot; summoned = !hideBot; sendFn({ type: 'panel_prefs', unibodyHideBot: hideBot }); }
      else { if (show) hideBot = false; summoned = !!show; if (wasHidden && !hideBot) sendFn({ type: 'panel_prefs', unibodyHideBot: false }); }
      if (!summoned) { anchored = false; menu?.setVisible(false); } syncLoop();
    },
    closeAll: () => { if (menu?.isOpen() || md?.isOpen() || (summoned && !idleShow)) { toggleMenu(false); menu?.setAsk(null); md?.close(); if (!idleShow) summoned = false; syncLoop(); return true; } return false; },
    standby: () => { menu?.setVisible(false); menu?.setAsk(null); md?.close(); setState('standby', 'Standby'); syncLoop(); },
    onMonitorMove, onHostEvent, isOpen: () => !!(menu?.isOpen() || md?.isOpen() || (active && summoned && !hideBot)),
  };
})();
