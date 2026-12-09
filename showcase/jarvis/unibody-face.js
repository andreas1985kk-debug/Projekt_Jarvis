// 5-state Micro-OLED animated face + Torso Text Display renderers for the 3D Companion Robot.
(() => {
  'use strict';
  const PAL = {
    standby: '#818cf8',
    listening: '#34d399',
    thinking: '#38bdf8',
    speaking: '#a78bfa',
    scanning: '#fbbf24',
    error: '#fb7185',
  };

  const TAGS = {
    standby: 'BEREIT',
    listening: 'HÖRT ZU',
    thinking: 'DENKT',
    speaking: 'ANTWORT',
    scanning: 'AKTION',
    error: 'HINWEIS',
  };

  function rrect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(x, y, w, h, r);
    else {
      const rr = Math.min(r, w / 2, h / 2);
      ctx.moveTo(x + rr, y);
      ctx.arcTo(x + w, y, x + w, y + h, rr);
      ctx.arcTo(x + w, y + h, x, y + h, rr);
      ctx.arcTo(x, y + h, x, y, rr);
      ctx.arcTo(x, y, x + w, y, rr);
      ctx.closePath();
    }
  }

  function createFaceRenderer(canvas) {
    let state = 'standby', muted = false, lookX = 0, lookY = 0, gazeX = 0, gazeY = 0, nextBlink = 140, t = 0, blinking = 0;
    let cachedBg = null, cachedW = 0, cachedH = 0, cachedCtx = null;

    function draw(dt = 0.016) {
      if (!canvas) return;
      const onDom = canvas.clientWidth > 0 && canvas.clientHeight > 0;
      const dpr = onDom ? Math.min(1.5, window.devicePixelRatio || 1) : 1;
      const cssW = onDom ? canvas.clientWidth : (canvas.width || 256);
      const cssH = onDom ? canvas.clientHeight : (canvas.height || 160);
      if (onDom) {
        const pxW = Math.round(cssW * dpr), pxH = Math.round(cssH * dpr);
        if (canvas.width !== pxW || canvas.height !== pxH) { canvas.width = pxW; canvas.height = pxH; }
      }
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      t += dt;
      if (--nextBlink <= 0) { blinking = 8; nextBlink = 120 + Math.random() * 170; }
      if (blinking > 0) blinking--;

      const k = 1 - Math.exp(-18 * dt);
      gazeX += (Math.max(-1, Math.min(1, lookX)) - gazeX) * k;
      gazeY += (Math.max(-1, Math.min(1, lookY)) - gazeY) * k;

      ctx.save();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (!cachedBg || cachedCtx !== ctx || cachedW !== cssW || cachedH !== cssH) {
        cachedCtx = ctx; cachedW = cssW; cachedH = cssH;
        cachedBg = ctx.createRadialGradient(cssW * 0.5, cssH * 0.44, cssW * 0.06, cssW * 0.5, cssH * 0.5, cssW * 0.68);
        cachedBg.addColorStop(0, '#12203e');
        cachedBg.addColorStop(1, '#03060f');
      }
      ctx.fillStyle = cachedBg;
      ctx.fillRect(0, 0, cssW, cssH);

      const cx = cssW / 2, cy = cssH * 0.44 + Math.sin(t * 2.1) * (cssH * 0.015);
      const col = muted && state === 'standby' ? PAL.error : (PAL[state] || PAL.standby);
      ctx.strokeStyle = col;
      ctx.fillStyle = col;
      // Fast dual-pass OLED glow instead of slow CPU shadowBlur filter
      const glowPad = Math.max(4, cssW * 0.024);
      const fillGlow = (x, y, w, h, r) => {
        ctx.globalAlpha = 0.22;
        rrect(ctx, x - glowPad * 0.5, y - glowPad * 0.5, w + glowPad, h + glowPad, r + glowPad * 0.5);
        ctx.fill();
        ctx.globalAlpha = 1;
        rrect(ctx, x, y, w, h, r);
        ctx.fill();
      };

      const lx = gazeX * (cssW * 0.145);
      const ly = gazeY * (cssH * 0.125);
      const sep = cssW * 0.215;
      const ew = cssW * 0.165;
      const openK = blinking > 0 ? 0.1 : 1;

      if (state === 'scanning') {
        for (const s of [-1, 1]) {
          fillGlow(cx + s * sep - ew / 2 + lx * 0.85, cy - cssH * 0.06 + ly * 0.85, ew, cssH * 0.13, 7);
        }
        const scanY = cy + cssH * 0.25 + Math.sin(t * 5.5) * (cssH * 0.08);
        ctx.lineWidth = Math.max(2.5, cssH * 0.028);
        ctx.beginPath();
        ctx.moveTo(cssW * 0.2, scanY);
        ctx.lineTo(cssW * 0.8, scanY);
        ctx.stroke();
      } else if (state === 'thinking') {
        for (const s of [-1, 1]) {
          const h = Math.max(5, cssH * 0.25 * openK);
          fillGlow(cx + s * sep - ew / 2 + lx * 0.85, cy - h / 2 + ly * 0.85, ew, h, ew / 2);
        }
        ctx.lineWidth = Math.max(3, cssH * 0.034);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(cx + lx * 0.4, cy + cssH * 0.29 + ly * 0.4, cssH * 0.095, t * 5.4, t * 5.4 + Math.PI * 1.25);
        ctx.stroke();
      } else if (state === 'listening') {
        for (const s of [-1, 1]) {
          const ex = cx + s * sep + lx;
          const ey = cy - cssH * 0.04 + ly;
          const h = Math.max(5, cssH * 0.34 * openK);
          fillGlow(ex - ew / 2, ey - h / 2, ew, h, ew / 2);
          if (openK > 0.5) {
            ctx.fillStyle = '#ffffff';
            ctx.beginPath();
            ctx.arc(ex + lx * 0.16 - ew * 0.14, ey + ly * 0.16 - h * 0.2, Math.max(2, ew * 0.17), 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = col;
          }
        }
        const bars = 7, gap = cssW * 0.06;
        for (let i = 0; i < bars; i++) {
          const bh = cssH * (0.07 + Math.abs(Math.sin(t * 10 + i * 0.8)) * 0.16);
          fillGlow(cx - ((bars - 1) * gap) / 2 + i * gap - cssW * 0.016, cy + cssH * 0.3 - bh / 2, cssW * 0.032, bh, 5);
        }
      } else {
        const eh = Math.max(5, cssH * (state === 'speaking' ? 0.32 : 0.36) * openK);
        for (const s of [-1, 1]) {
          const ex = cx + s * sep + lx;
          const ey = cy + ly;
          fillGlow(ex - ew / 2, ey - eh / 2, ew, eh, Math.min(ew / 2, eh / 2));
          if (openK > 0.5) {
            ctx.fillStyle = '#ffffff';
            ctx.beginPath();
            ctx.arc(ex + lx * 0.16 - ew * 0.14, ey + ly * 0.16 - eh * 0.19, Math.max(2, ew * 0.17), 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = col;
          }
        }
        ctx.lineWidth = Math.max(3, cssH * 0.032);
        ctx.lineCap = 'round';
        if (state === 'speaking') {
          const mw = cssW * (0.14 + 0.05 * Math.sin(t * 13));
          const mh = cssH * (0.06 + Math.abs(Math.sin(t * 10.5)) * 0.1);
          fillGlow(cx + lx * 0.45 - mw / 2, cy + cssH * 0.3 + ly * 0.35 - mh / 2, mw, mh, mh / 2);
        } else {
          ctx.beginPath();
          ctx.arc(cx + lx * 0.45, cy + cssH * 0.25 + ly * 0.35, cssH * 0.13, 0.22 * Math.PI, 0.78 * Math.PI);
          ctx.stroke();
        }
      }
      ctx.restore();
    }

    return {
      setState: (s) => { state = PAL[s] ? s : 'standby'; },
      setMuted: (m) => { muted = !!m; },
      setGaze: (nx, ny) => { lookX = nx; lookY = ny; },
      draw,
    };
  }

  function wrapLines(ctx, text, maxW, maxLines) {
    const words = String(text || 'Bereit').trim().split(/\s+/).filter(Boolean);
    if (!words.length) return ['Bereit'];
    const lines = [];
    let cur = '';
    for (let wd of words) {
      const cand = cur ? `${cur} ${wd}` : wd;
      if (ctx.measureText(cand).width <= maxW) { cur = cand; continue; }
      if (cur) lines.push(cur);
      if (ctx.measureText(wd).width > maxW) {
        while (wd.length > 3 && ctx.measureText(`${wd}…`).width > maxW) wd = wd.slice(0, -1);
        cur = `${wd}…`;
      } else cur = wd;
      if (lines.length >= maxLines) break;
    }
    if (cur && lines.length < maxLines) lines.push(cur);
    if (lines.length === maxLines && words.join(' ').length > lines.join(' ').length + 2) {
      let last = lines[maxLines - 1];
      while (last.length > 3 && ctx.measureText(`${last}…`).width > maxW) last = last.slice(0, -1);
      if (!last.endsWith('…')) lines[maxLines - 1] = `${last.trimEnd()}…`;
    }
    return lines;
  }

  function createChestDisplayRenderer(canvas) {
    let state = 'standby', muted = false, tag = '', text = 'Bereit', t = 0;

    function draw(dt = 0.016) {
      if (!canvas) return;
      const W = canvas.width || 512, H = canvas.height || 340;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      t += dt;

      const effective = muted && state === 'standby' ? 'error' : state;
      const accent = PAL[effective] || PAL.standby;
      const badgeText = tag || (muted && state === 'standby' ? 'STUMM' : (TAGS[effective] || 'BEREIT'));

      ctx.clearRect(0, 0, W, H);
      const grad = ctx.createLinearGradient(0, 0, 0, H);
      grad.addColorStop(0, '#091124');
      grad.addColorStop(1, '#0f172a');
      ctx.fillStyle = grad;
      rrect(ctx, 8, 8, W - 16, H - 16, 26);
      ctx.fill();

      ctx.strokeStyle = 'rgba(148, 163, 184, 0.22)';
      ctx.lineWidth = 3;
      ctx.stroke();

      // Top status row
      ctx.fillStyle = accent;
      ctx.shadowColor = accent;
      ctx.shadowBlur = 12;
      ctx.beginPath();
      ctx.arc(46, 52, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;

      ctx.font = '700 24px "Segoe UI Variable Text", "Inter", system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = accent;
      ctx.fillText(badgeText, 68, 53);

      const now = new Date();
      const clock = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
      ctx.fillStyle = 'rgba(148, 163, 184, 0.14)';
      rrect(ctx, W - 124, 32, 88, 40, 20);
      ctx.fill();
      ctx.fillStyle = '#cbd5e1';
      ctx.font = '600 20px ui-monospace, monospace';
      ctx.textAlign = 'center';
      ctx.fillText(clock, W - 80, 53);

      // Main readable text on Torso display
      const clean = String(text || 'Bereit').trim() || 'Bereit';
      const big = clean.length <= 22;
      ctx.fillStyle = '#f8fafc';
      ctx.font = `600 ${big ? 38 : 31}px "Segoe UI Variable Text", "Inter", system-ui, sans-serif`;
      ctx.textAlign = 'left';
      const lines = wrapLines(ctx, clean, W - 76, 3);
      const step = big ? 48 : 40;
      const startY = H * 0.52 - ((lines.length - 1) * step) / 2;
      lines.forEach((ln, i) => ctx.fillText(ln, 38, startY + i * step));

      // Bottom animated progress / voice indicator strip
      const barY = H - 48;
      ctx.fillStyle = 'rgba(148, 163, 184, 0.2)';
      rrect(ctx, 38, barY, W - 76, 10, 5);
      ctx.fill();

      ctx.fillStyle = accent;
      if (effective === 'thinking' || effective === 'scanning') {
        const span = (W - 76) * 0.34;
        const pos = 38 + ((W - 76 - span) * (0.5 + 0.5 * Math.sin(t * 3.4)));
        rrect(ctx, pos, barY, span, 10, 5);
        ctx.fill();
      } else {
        const ratio = effective === 'listening' || effective === 'speaking'
          ? 0.42 + 0.42 * Math.abs(Math.sin(t * 7.5))
          : 0.78;
        rrect(ctx, 38, barY, Math.max(28, (W - 76) * ratio), 10, 5);
        ctx.fill();
      }
    }

    return {
      setState: (s) => { state = PAL[s] ? s : 'standby'; },
      setMuted: (m) => { muted = !!m; },
      setDisplay: ({ tag: nextTag, text: nextText } = {}) => {
        if (nextTag !== undefined) tag = String(nextTag || '');
        if (nextText !== undefined) text = String(nextText || 'Bereit');
      },
      draw,
    };
  }

  function createMarvinTowelCanvas() {
    const c = document.createElement('canvas'); c.width = 256; c.height = 256;
    const ctx = c.getContext('2d');
    if (!ctx) return c;
    ctx.fillStyle = '#2d7491'; ctx.fillRect(0, 0, 256, 256);
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    for (let y = 0; y < 256; y += 6) ctx.fillRect(0, y, 256, 2);
    for (let x = 0; x < 256; x += 6) ctx.fillRect(x, 0, 2, 256);
    ctx.fillStyle = '#f5b841'; ctx.fillRect(0, 176, 256, 16);
    ctx.fillStyle = '#f4ebd9'; ctx.fillRect(0, 200, 256, 14);
    ctx.fillStyle = '#1b495c'; ctx.fillRect(0, 222, 256, 10);
    return c;
  }

  function drawMarvinEyeShape(ctx, cx, cy, w, h, tilt, mode, side, t, colorHex, blink, sighProg) {
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(tilt);
    let sy = 1 - blink * 0.88;
    if (mode === 'annoyed') sy *= 0.36;
    else if (mode === 'listening') sy *= 1.15;
    else if (mode === 'thinking' && side === 1) sy *= 0.65;
    ctx.scale(1, Math.max(0.08, sy));

    const topW = w * 0.52, botW = w * 0.14, topY = -h * 0.46, botY = h * 0.52, r = 18;
    ctx.beginPath(); ctx.moveTo(-topW + r, topY); ctx.lineTo(topW - r, topY);
    ctx.quadraticCurveTo(topW, topY, topW - 4, topY + r);
    ctx.lineTo(botW + 10, botY - 12); ctx.quadraticCurveTo(0, botY + 10, -botW - 10, botY - 12);
    ctx.lineTo(-topW + 4, topY + r); ctx.quadraticCurveTo(-topW, topY, -topW + r, topY);
    ctx.closePath();

    ctx.lineJoin = 'round'; ctx.lineWidth = 22; ctx.strokeStyle = '#07080b'; ctx.stroke();
    ctx.fillStyle = '#04080b'; ctx.fill();
    ctx.save(); ctx.clip();
    ctx.fillStyle = '#04090c'; ctx.fillRect(-w, -h, w * 2, h * 2);
    ctx.globalAlpha = mode === 'floating' ? 0.72 + Math.sin(t * 2.2) * 0.24 : mode === 'depressed' ? 0.94 * (1 - (sighProg || 0) * 0.4) : 0.96;
    ctx.fillStyle = colorHex; ctx.fillRect(-w, -h, w * 2, h * 2);
    ctx.globalAlpha = 1;

    if (mode === 'listening') {
      ctx.fillStyle = '#061014'; ctx.fillRect(-w, -h, w * 2, h * 2);
      const bars = 7, bw = (w * 0.88) / bars;
      for (let i = 0; i < bars; i++) {
        const bh = h * 0.82 * (0.32 + 0.62 * Math.abs(Math.sin(t * 6.5 + i * 0.9 + side * 1.4)));
        ctx.fillStyle = colorHex; ctx.fillRect(-w * 0.44 + i * bw + 4, h * 0.38 - bh, bw - 8, bh);
      }
    } else if (mode === 'thinking') {
      ctx.fillStyle = 'rgba(6,10,14,0.72)'; ctx.fillRect(-w, -h, w * 2, h * 2);
      const sx = Math.sin(t * 3.2) * (w * 0.36), g = ctx.createLinearGradient(sx - 45, 0, sx + 45, 0);
      g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.5, colorHex); g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g; ctx.fillRect(sx - 45, -h, 90, h * 2);
      for (let d = 0; d < 3; d++) {
        const p = (Math.sin(t * 5 - d * 1.1) + 1) * 0.5;
        ctx.fillStyle = '#ffffff'; ctx.globalAlpha = 0.25 + p * 0.75;
        ctx.beginPath(); ctx.arc(-44 + d * 44, -4, 9 + p * 4, 0, Math.PI * 2); ctx.fill();
      }
      ctx.globalAlpha = 1;
    } else if (mode === 'speaking') {
      ctx.fillStyle = 'rgba(5,12,12,0.75)'; ctx.fillRect(-w, -h, w * 2, h * 2);
      const segs = 9, sw = (w * 0.9) / segs;
      for (let i = 0; i < segs; i++) {
        const sh = h * 0.85 * (0.18 + 0.78 * Math.abs(Math.sin(t * 11 + i * 0.75) * Math.cos(t * 4.3 - i)));
        ctx.fillStyle = colorHex; ctx.fillRect(-w * 0.45 + i * sw + 3, -sh * 0.5, sw - 6, sh);
      }
    }
    ctx.fillStyle = 'rgba(0,0,0,0.12)';
    for (let gy = -h; gy < h; gy += 16) ctx.fillRect(-w, gy, w * 2, 3);
    for (let gx = -w; gx < w; gx += 16) ctx.fillRect(gx, -h, 3, h * 2);
    ctx.fillStyle = 'rgba(255,255,255,0.16)'; ctx.fillRect(-w, topY, w * 2, 12);
    ctx.restore(); ctx.restore();
  }

  function drawMarvinEyes(canvas, { mode = 'depressed', color = '#5ef2d6', t = 0, sigh = false, sighProgress = 0 } = {}) {
    const ctx = canvas?.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const bp = mode === 'depressed' ? 4.8 : 6.2, ph = t % bp;
    let blink = ph > bp - 0.22 ? Math.sin(((ph - (bp - 0.22)) / 0.22) * Math.PI) : 0;
    if (sigh) blink = Math.max(blink, Math.sin(sighProgress * Math.PI) * 0.75);
    const tilt = mode === 'annoyed' ? 0.24 : mode === 'listening' ? 0.04 : 0.14;
    const tiltL = mode === 'thinking' ? 0.06 : tilt, tiltR = mode === 'thinking' ? -0.18 : -tilt;
    drawMarvinEyeShape(ctx, 318, 175, 245, 148, tiltL, mode, -1, t, color, blink, sighProgress);
    drawMarvinEyeShape(ctx, 706, 175, 245, 148, tiltR, mode, 1, t, color, blink, sighProgress);
  }

  const MODE_ALIAS = { standby: 'depressed', scanning: 'thinking', error: 'annoyed' };
  const drawMarvinCompat = (canvas, state, muted, _gx, _gy, t, blink) => drawMarvinEyes(canvas, {
    mode: muted && state === 'standby' ? 'annoyed' : (MODE_ALIAS[state] || state),
    color: (PAL[muted && state === 'standby' ? 'error' : (PAL[state] ? state : 'standby')]).glow,
    t, sigh: !!blink, sighProgress: blink ? 0.5 : 0,
  });

  const clampN = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
  const lerpN = (a, b, t) => a + (b - a) * (t > 1 ? 1 : t < 0 ? 0 : t);

  function resolveSidekickTarget(f, cx, cy, bx, by, w, h, iw, ih, botPad = 52, model = 'marvin', size = 78, safe = null) {
    const m = model === 'marvin', pad = clampN(Math.round(Math.min(iw, ih) * 0.015), 8, 18);
    const sL = safe?.left || 0, sR = safe?.right || 0, sT = safe?.top || 0;
    const minX = sL + pad, maxX = Math.max(minX, iw - sR - w - pad), minY = sT + pad, maxY = Math.max(minY, ih - botPad - h);
    const lM = m ? w * 0.23 : 0, rM = m ? w * 0.77 : w, tM = m ? h * 0.08 : 0;
    const bufX = clampN(Math.round(size * 1.45), 48, Math.max(48, Math.round(iw * 0.16)));
    const rightNeed = (w - lM) + bufX + pad + sR, hystX = Math.max(100, Math.round(iw * 0.08));
    if (!f.sideX) f.sideX = cx > iw - rightNeed ? 'left' : 'right';
    else if (f.sideX === 'right' && cx > iw - rightNeed) f.sideX = 'left';
    else if (f.sideX === 'left' && cx < iw - rightNeed - hystX) f.sideX = 'right';
    const botNeed = h + botPad + 64, hystY = Math.max(76, Math.round(ih * 0.08));
    if (!f.sideY) f.sideY = cy > ih - botNeed ? 'above' : 'below';
    else if (f.sideY === 'below' && cy > ih - botNeed) f.sideY = 'above';
    else if (f.sideY === 'above' && cy < ih - botNeed - hystY) f.sideY = 'below';
    const dx = f.sideX === 'left' ? -(rM + bufX) : (bufX - lM), dy = f.sideY === 'above' ? -(h + 52) : (64 - tM);
    let tx = clampN(cx + dx, minX, maxX), ty = clampN(cy + dy, minY, maxY);
    const mcx = bx + w * 0.5, evPad = Math.max(34, Math.round(size * 0.48));
    const nearBody = cx >= bx + lM - evPad && cx <= bx + rM + evPad && cy >= by + tM - evPad && cy <= by + h + evPad;
    if (nearBody) {
      const goRight = Math.abs(mcx - cx) > 6 ? mcx >= cx : cx < (minX + maxX + w) * 0.5;
      let ex = goRight ? cx + bufX - lM + 24 : cx - (rM + bufX) - 24;
      const clampedEx = clampN(ex, minX, maxX);
      const clearX = goRight ? (clampedEx + lM) - cx >= 28 : cx - (clampedEx + rM) >= 28;
      if (!clearX) ty = cy > (minY + maxY + h) * 0.5 ? Math.max(minY, cy - h - 56) : Math.min(maxY, cy + 68);
      tx = clampedEx;
      f.evading = true;
    } else f.evading = false;
    return { tx, ty, evading: !!f.evading };
  }

  function stepSidekickFollow(f, bx, by, smx, smy, tx, ty, canMove, reachDist, distToCenter, dt, opts = {}) {
    const d = clampN(Number(dt) || 0, 0, 0.05), iw = opts.iw || 1920, ih = opts.ih || 1080;
    if (!Number.isFinite(f.lx) || (!f.jp && Math.hypot(bx - f.prevBx, by - f.prevBy) > 100)) {
      f.lx = bx; f.ly = by; f.vx = 0; f.vy = 0; f.chasing = false; f.farSince = 0;
    }
    if (!canMove) {
      f.jp = null; f.farSince = 0; f.startJp = false;
      const kStop = Math.exp(-8.5 * d);
      f.vx *= kStop; f.vy *= kStop; f.prevBx = bx; f.prevBy = by;
      const sp = Math.hypot(f.vx, f.vy);
      return { bx, by, vx: sp > 4 ? f.vx : 0, vy: sp > 4 ? f.vy : 0, jpPhase: null, jpAmt: 0 };
    }
    const distTgt = Math.hypot(tx - bx, ty - by), longDist = Math.max(460, Math.min(iw, ih) * 0.52);
    if (!f.jp && opts.jpReady === true && !opts.evading) {
      if (f.startJp) { f.startJp = false; f.farSince = 0; f.jp = { phase: 'strap', t: 0, dur: 1.15, sx: bx, sy: by, ex: tx, ey: ty, baseY: by }; }
      else if (distTgt >= longDist) { f.farSince = (f.farSince || 0) + d; if (f.farSince > 0.24) { f.farSince = 0; f.jp = { phase: 'strap', t: 0, dur: 1.05, sx: bx, sy: by, ex: tx, ey: ty, baseY: by }; } }
      else f.farSince = 0;
    }
    if (f.jp) {
      const jp = f.jp; jp.t += d;
      if (jp.phase === 'strap') {
        const u = clampN(jp.t / jp.dur, 0, 1); jp.ex += (tx - jp.ex) * (1 - Math.exp(-1.8 * d)); jp.ey += (ty - jp.ey) * (1 - Math.exp(-1.8 * d));
        if (u >= 1) { jp.phase = 'fly'; jp.t = 0; jp.sx = bx; jp.sy = by; jp.dur = clampN(Math.hypot(jp.ex - bx, jp.ey - by) / 145, 1.45, 4.2); }
        f.vx = f.vy = 0; f.lx = f.prevBx = bx; f.ly = f.prevBy = by;
        return { bx, by, vx: 0, vy: 0, jpPhase: 'strap', jpAmt: u };
      }
      if (jp.phase === 'fly') {
        jp.ex += (tx - jp.ex) * (1 - Math.exp(-1.8 * d)); jp.ey += (ty - jp.ey) * (1 - Math.exp(-1.8 * d));
        const u = clampN(jp.t / jp.dur, 0, 1), e = 0.5 * (1 - Math.cos(Math.PI * u));
        const lift = -Math.sin(u * Math.PI) * clampN(Math.hypot(jp.ex - jp.sx, jp.ey - jp.sy) * 0.055, 14, 40);
        const nbx = lerpN(jp.sx, jp.ex, e), nby = Math.max(8, lerpN(jp.sy, jp.ey, e) + lift);
        f.vx = (nbx - bx) / Math.max(0.008, d); f.vy = (nby - by) / Math.max(0.008, d);
        f.lx = f.prevBx = nbx; f.ly = f.prevBy = nby;
        if (u >= 1) { jp.phase = 'land'; jp.t = 0; jp.dur = 0.55; }
        return { bx: nbx, by: nby, vx: f.vx, vy: f.vy, jpPhase: 'fly', jpAmt: 1 };
      }
      const u = clampN(jp.t / jp.dur, 0, 1);
      f.vx *= Math.exp(-8.5 * d); f.vy *= Math.exp(-8.5 * d); f.lx = f.prevBx = bx; f.ly = f.prevBy = by;
      if (u >= 1) f.jp = null;
      return { bx, by, vx: 0, vy: 0, jpPhase: 'land', jpAmt: 1 - u };
    }
    const kLag = 1 - Math.exp((opts.evading ? -4.2 : (opts.kLag ?? -2.4)) * d), needDist = opts.evading ? 0 : reachDist;
    if (opts.evading || distToCenter >= needDist) {
      f.lx += (tx - f.lx) * kLag; f.ly += (ty - f.ly) * kLag; f.chasing = true;
    } else if (f.chasing && distToCenter >= needDist * 0.68 && Math.hypot(f.lx - bx, f.ly - by) > 10) {
      f.lx += (tx - f.lx) * (kLag * 0.5); f.ly += (ty - f.ly) * (kLag * 0.5);
    } else {
      f.chasing = false; f.lx = bx; f.ly = by;
    }
    const damp = Math.exp(-5.8 * d);
    f.vx = (f.vx + (f.lx - bx) * (opts.evading ? 8.2 : 9.2) * d) * damp;
    f.vy = (f.vy + (f.ly - by) * (opts.evading ? 8.2 : 9.2) * d) * damp;
    const rawSp = Math.hypot(f.vx, f.vy), maxSp = opts.evading ? 165 : (opts.maxSp ?? 290);
    if (rawSp > maxSp) { const s = maxSp / rawSp; f.vx *= s; f.vy *= s; }
    const nbx = bx + f.vx * d, nby = by + f.vy * d, sp = Math.hypot(f.vx, f.vy);
    f.prevBx = nbx; f.prevBy = nby;
    return { bx: nbx, by: nby, vx: sp > 4 ? f.vx : 0, vy: sp > 4 ? f.vy : 0, jpPhase: null, jpAmt: 0 };
  }

  function monitorEntryPos(bx, by, dx, dy, w, h, iw, ih, botPad = 52, meta = null) {
    if (meta && (meta.dirX || meta.dirY)) {
      const mx = Number.isFinite(meta.cy) ? meta.cy - h * 0.42 : by;
      const nx = meta.dirX > 0 ? -Math.round(w * 0.56) : meta.dirX < 0 ? iw - Math.round(w * 0.44) : clampN(Number.isFinite(meta.cx) ? meta.cx - w * 0.5 : bx, 12, Math.max(12, iw - w - 12));
      const ny = meta.dirY > 0 ? -Math.round(h * 0.52) : meta.dirY < 0 ? ih - Math.round(h * 0.48) : clampN(mx, 12, Math.max(12, ih - h - botPad));
      return { bx: nx, by: ny };
    }
    const horiz = Math.abs(dx) >= Math.abs(dy);
    const nx = horiz && dx < -40 ? clampN(bx + dx, -w - 20, -Math.round(w * 0.65))
      : horiz && dx > 40 ? clampN(bx + dx, iw - Math.round(w * 0.35), iw + 20)
      : clampN(bx + dx, 12, Math.max(12, iw - w - 12));
    const ny = !horiz && dy < -40 ? clampN(by + dy, -h - 20, -Math.round(h * 0.6))
      : !horiz && dy > 40 ? clampN(by + dy, ih - Math.round(h * 0.4), ih + 20)
      : clampN(by + dy, 12, Math.max(12, ih - h - botPad));
    return { bx: nx, by: ny };
  }

  function createStudioEnv(THREE, renderer) {
    if (!THREE?.PMREMGenerator || !renderer) return null;
    const c = document.createElement('canvas'); c.width = 256; c.height = 128;
    const x = c.getContext('2d');
    if (!x) return null;
    // High-contrast studio flags (bright softboxes + dark negative fill) so real metals show crisp specular bands
    const bg = x.createLinearGradient(0, 0, 0, 128);
    bg.addColorStop(0, '#dbe6f5'); bg.addColorStop(0.28, '#475569'); bg.addColorStop(0.5, '#1e293b');
    bg.addColorStop(0.54, '#e2e8f0'); bg.addColorStop(0.76, '#334155'); bg.addColorStop(1, '#0f172a');
    x.fillStyle = bg; x.fillRect(0, 0, 256, 128);
    x.fillStyle = '#ffffff'; x.fillRect(18, 12, 52, 42); x.fillRect(148, 16, 56, 40);
    x.fillStyle = '#fff3cf'; x.fillRect(92, 22, 34, 46);
    x.fillStyle = '#0b101b'; x.fillRect(74, 42, 16, 48); x.fillRect(212, 36, 26, 54);
    const tex = new THREE.CanvasTexture(c);
    tex.mapping = THREE.EquirectangularReflectionMapping;
    if (THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
    const pmrem = new THREE.PMREMGenerator(renderer);
    const rt = pmrem.fromEquirectangular(tex);
    pmrem.dispose(); tex.dispose();
    return rt;
  }

  function createMarvinJetpack(THREE, parent, darkMetal, trimMat, geos = [], mats = []) {
    const tr = (g) => { geos.push(g); return g; }, jg = new THREE.Group(), fl = [];
    const flameMat = new THREE.MeshBasicMaterial({ color: 0xff8a1f, transparent: true, opacity: 0.94, depthWrite: false });
    const coreMat = new THREE.MeshBasicMaterial({ color: 0xfff5c0, transparent: true, opacity: 0.98, depthWrite: false });
    mats.push(flameMat, coreMat);
    const add = (g, m, pos, rot, into = jg) => { const x = new THREE.Mesh(tr(g), m); if (pos) x.position.set(...pos); if (rot) x.rotation.set(...rot); into.add(x); return x; };
    add(new THREE.BoxGeometry(0.56, 0.34, 0.2), darkMetal, [0, 0.05, 0]);
    add(new THREE.BoxGeometry(0.46, 0.08, 0.52), trimMat, [0, 0.07, 0.22]);
    for (const s of [-1, 1]) {
      add(new THREE.CylinderGeometry(0.11, 0.11, 0.44, 16), darkMetal, [s * 0.31, 0.05, -0.04], [0.22, 0, 0]);
      add(new THREE.SphereGeometry(0.11, 16, 12), trimMat, [s * 0.31, 0.26, 0.01]);
      add(new THREE.TorusGeometry(0.116, 0.02, 10, 22), trimMat, [s * 0.31, 0.09, -0.03], [Math.PI / 2 + 0.22, 0, 0]);
      add(new THREE.CylinderGeometry(0.075, 0.105, 0.13, 14), darkMetal, [s * 0.31, -0.20, -0.10], [0.34, 0, 0]);
      const fg = new THREE.Group(); fg.position.set(s * 0.31, -0.24, -0.12); fg.rotation.set(0.38, 0, 0); fg.visible = false;
      add(new THREE.ConeGeometry(0.105, 0.58, 14), flameMat, [0, -0.29, 0], [Math.PI, 0, 0], fg);
      add(new THREE.ConeGeometry(0.055, 0.38, 12), coreMat, [0, -0.20, 0], [Math.PI, 0, 0], fg);
      jg.add(fg); fl.push(fg);
    }
    jg.position.set(0, 0.08, -0.34); jg.scale.setScalar(0.001); jg.visible = false;
    jg.userData = { fl, flameMat, coreMat }; parent.add(jg);
    return jg;
  }

  function animateMarvin(parts, st, dt) {
    const { root, chestG, headG, legs, arms, towelPivot, jetpack } = parts || {};
    if (!root || !headG || !legs?.length || !arms?.length) return;
    const fl = st.mode === 'floating', dep = st.mode === 'depressed', spk = st.mode === 'speaking', jp = st.jpPhase || null, jAmt = clampN(Number(st.jpAmt) || 0, 0, 1);
    if (jetpack) {
      jetpack.visible = jAmt > 0.02;
      if (jetpack.visible) {
        if (jp === 'strap') {
          const bring = clampN(jAmt / 0.55, 0, 1), e = 0.5 * (1 - Math.cos(Math.PI * bring));
          jetpack.scale.setScalar(0.65 + 0.35 * clampN(jAmt / 0.28, 0, 1));
          jetpack.position.set(0.92 * (1 - e), 0.16 + Math.sin(e * Math.PI) * 0.12, 0.36 - e * 0.7);
          jetpack.rotation.set(0, (1 - e) * 1.15, (1 - e) * -0.22);
        } else {
          jetpack.scale.setScalar(clampN(jp === 'fly' ? 1 : jAmt, 0.05, 1));
          jetpack.position.set(0, 0.08, -0.34); jetpack.rotation.set(0, 0, 0);
        }
      }
      const flyFlame = jp === 'fly' || (jp === 'strap' && jAmt > 0.72), pulse = jp === 'fly' ? 0.92 + 0.42 * Math.sin(st.t * 32) : (jAmt - 0.68) * 2.5;
      for (const c of jetpack.userData?.fl || []) { c.visible = flyFlame; if (flyFlame) c.scale.set(0.95 + 0.14 * Math.sin(st.t * 24), Math.max(0.28, pulse), 0.95 + 0.14 * Math.cos(st.t * 24)); }
    }
    const vl = clampN(Number(st.voiceLevel) || (spk ? 0.3 : 0), 0, 1);
    if (dep && !st.sigh && !st.clearThroat && (Number(st.vx) || 0) === 0 && (Number(st.vy) || 0) === 0) {
      st.nextSigh = (st.nextSigh ?? 5.5) - dt;
      st.nextClear = (st.nextClear ?? 11.5) - dt;
      if (st.nextClear <= 0) { st.clearThroat = true; st.cp = 0; st.nextClear = 18.5; }
      else if (st.nextSigh <= 0) { st.sigh = true; st.sp = 0; st.nextSigh = 12.5; }
    }
    let sv = 0, cv = 0, cj = 0;
    if (st.sigh) {
      st.sp += dt / 2.7;
      if (st.sp >= 1) { st.sigh = false; st.sp = 0; } else sv = Math.sin(st.sp * Math.PI);
    }
    if (st.clearThroat) {
      st.cp = (st.cp || 0) + dt / 1.35;
      if (st.cp >= 1) { st.clearThroat = false; st.cp = 0; }
      else { cv = Math.sin(st.cp * Math.PI); cj = cv * Math.pow(Math.abs(Math.sin(st.cp * Math.PI * 2.2)), 1.5); }
    }
    const vx = Number(st.vx) || 0, vy = Number(st.vy) || 0, spd = Math.hypot(vx, vy);
    const targetWa = fl ? 0 : (1 - Math.exp(-spd / 190));
    st.wa = lerpN(st.wa || 0, targetWa < 0.03 ? 0 : targetWa, dt * (targetWa > (st.wa || 0) ? 4.4 : 3.0));
    // Leicht trabendes, schweres Schlurfen nach 2005er Filmvorbild (gut lesbare Schritte bei ~320 px/s)
    if (st.wa > 0.005) st.wp = (st.wp || 0) + dt * (1.35 + st.wa * 4.5);
    const wp = st.wp || 0, wa = st.wa || 0;

    // Drehbewegung in Laufrichtung (+X rechts, -X links); beim Anschnallen & Fliegen gut sichtbares Seiten-/3/4-Profil
    const strapYaw = jp === 'strap' ? (jAmt < 0.5 ? -0.82 * Math.sin((jAmt / 0.5) * Math.PI) : 1.05 * Math.min(1, (jAmt - 0.5) / 0.35)) : null;
    const flyYaw = jp === 'fly' ? (Math.abs(vx) > 8 ? clampN(Math.atan2(vx, 68), -1.32, 1.32) : 1.15) : null;
    const walkYaw = strapYaw !== null ? strapYaw : flyYaw !== null ? flyYaw : spd > 22
      ? clampN(Math.atan2(vx, 190) + (Math.abs(vx) < 28 ? Math.sign(vy || 1) * 0.14 : 0), -0.88, 0.88)
      : (st.gx || 0) * 0.14;
    st.yaw = lerpN(st.yaw || 0, walkYaw, dt * (jp === 'strap' ? 6.2 : spd > 22 ? 3.5 : 1.8));

    const bob = jp === 'strap' ? 0 : jp === 'fly' ? -0.02 + Math.sin(st.t * 4.2) * 0.03 : fl ? 0.28 + Math.sin(st.t * 1.9) * 0.09 : Math.abs(Math.sin(wp)) * 0.048 * wa + cj * 0.03;
    root.position.y = lerpN(root.position.y, bob, dt * (jp === 'fly' || fl ? 5 : 7));
    root.rotation.x = lerpN(root.rotation.x, (jp === 'fly' ? 0.34 : jp === 'strap' ? -0.04 : fl ? -0.06 : 0.15 * wa) + Math.sin(wp * 2) * 0.02 * wa, dt * 4.2);
    root.rotation.y = st.yaw;
    root.rotation.z = lerpN(root.rotation.z, jp === 'fly' ? clampN(-vx / 520, -0.22, 0.22) : Math.cos(wp) * 0.085 * wa, dt * 5.0);
    if (chestG) {
      chestG.rotation.x = lerpN(chestG.rotation.x, (jp === 'strap' ? 0.14 : dep ? 0.1 : spk ? 0.07 + vl * 0.05 : 0.04) + 0.08 * wa + sv * 0.09 - cj * 0.09, dt * 3.0);
    }

    const stride = jp ? 0 : Math.sin(wp) * 0.56 * wa;
    legs[0].rotation.x = jp === 'fly' ? 0.28 + Math.sin(st.t * 3.4) * 0.09 : fl ? Math.sin(st.t * 1.9) * 0.16 + 0.1 : lerpN(legs[0].rotation.x, stride, dt * 8);
    legs[1].rotation.x = jp === 'fly' ? 0.28 - Math.sin(st.t * 3.4) * 0.09 : fl ? Math.sin(st.t * 1.9 + 0.9) * 0.16 + 0.1 : lerpN(legs[1].rotation.x, -stride, dt * 8);
    legs[0].rotation.z = lerpN(legs[0].rotation.z, -Math.max(0, -stride) * 0.12, dt * 8);
    legs[1].rotation.z = lerpN(legs[1].rotation.z, Math.max(0, stride) * 0.12, dt * 8);
    if (legs[0].userData?.ankle) legs[0].userData.ankle.rotation.x = lerpN(legs[0].userData.ankle.rotation.x, -stride * 0.44, dt * 8);
    if (legs[1].userData?.ankle) legs[1].userData.ankle.rotation.x = lerpN(legs[1].userData.ankle.rotation.x, stride * 0.44, dt * 8);

    // Schwere, leicht mitpendelnde Arme beim ruhigen Trab; beim Anschnallen greifen beide sichtbar nach Jetpack & Gurten
    const br = Math.sin(st.t * 1.15), armSw = stride * 0.44, slump = dep ? 0.08 : spk ? 0.05 + vl * 0.11 : 0;
    const strapArm = jp === 'strap' ? (jAmt < 0.48 ? -0.95 * Math.sin((jAmt / 0.48) * Math.PI) : 0.72 * Math.sin(((jAmt - 0.48) / 0.52) * Math.PI)) : jp === 'fly' ? -0.18 : 0, speakArm = spk ? Math.sin(st.t * 2.1) * (0.04 + vl * 0.1) : 0;
    arms[0].rotation.set(lerpN(arms[0].rotation.x, 0.1 + slump + sv * 0.16 - armSw + strapArm + speakArm, dt * 6.5), 0, -0.23 - br * 0.015 - sv * 0.1 - wa * 0.04 - (jp === 'strap' ? 0.34 : jp === 'fly' ? 0.22 : spk ? vl * 0.07 : 0));
    arms[1].rotation.set(lerpN(arms[1].rotation.x, 0.1 + slump + sv * 0.16 + armSw + strapArm - speakArm * 0.6 - cv * 0.68, dt * 6.5), 0, 0.23 + br * 0.015 + sv * 0.1 + wa * 0.04 + (jp === 'strap' ? 0.34 : jp === 'fly' ? 0.22 : spk ? vl * 0.07 : 0) - cv * 0.16);
    if (arms[0].userData?.elbow) arms[0].userData.elbow.rotation.x = lerpN(arms[0].userData.elbow.rotation.x, -0.14 - Math.max(0, -armSw) * 0.48 - sv * 0.16 - (jp === 'strap' ? 0.78 : 0) - (spk ? 0.18 + vl * 0.24 : 0), dt * 7);
    if (arms[1].userData?.elbow) arms[1].userData.elbow.rotation.x = lerpN(arms[1].userData.elbow.rotation.x, -0.14 - Math.max(0, armSw) * 0.48 - sv * 0.16 - (jp === 'strap' ? 0.78 : 0) - (spk ? 0.12 + vl * 0.14 : 0) - cv * 0.85, dt * 7);
    if (towelPivot) {
      towelPivot.rotation.z = Math.sin(st.t * 1.5) * 0.05 - arms[1].rotation.z * 0.5 - Math.sin(wp) * 0.18 * wa;
      towelPivot.rotation.x = lerpN(towelPivot.rotation.x, 0.22 * wa + Math.cos(wp) * 0.08 * wa + cj * 0.24, dt * 5.5);
    }

    // Film-typischer schwerer Kopf-Slump: langsames Absenken im Standby, Raeusper-Zucken & schweres Nicken beim Reden
    const droop = 0.5 - 0.5 * Math.cos(st.t * 0.52);
    let hx = 0.11 + br * 0.02 + sv * 0.3 - cj * 0.14 + Math.sin(wp * 2) * 0.035 * wa + (dep ? 0.14 + droop * 0.09 : spk ? 0.13 + vl * 0.12 + Math.sin(st.t * 2.3) * (0.035 + vl * 0.065) : st.mode === 'listening' ? 0.04 : st.mode === 'thinking' ? 0.09 : 0.1);
    let hy = (st.mode === 'annoyed' ? Math.sin(st.t * 7.5) * 0.06 : spk ? Math.sin(st.t * 1.35) * (0.05 + vl * 0.07) : cv * 0.18) - st.yaw * 0.24 * wa;
    let hz = (dep ? -0.05 + Math.sin(st.t * 0.45) * 0.03 : spk ? -0.08 + Math.sin(st.t * 0.9) * 0.04 : st.mode === 'listening' ? 0.15 : st.mode === 'thinking' ? Math.sin(st.t * 0.85) * 0.12 : 0) - Math.cos(wp) * 0.04 * wa;
    if (st.track) { hy += st.gx * (0.34 * (1 - wa * 0.5)); hx += st.gy * 0.18; }
    headG.rotation.set(lerpN(headG.rotation.x, hx, dt * 2.4), lerpN(headG.rotation.y, hy, dt * 2.2), lerpN(headG.rotation.z, hz, dt * 2.4));
  }

  (globalThis.Jarvis ??= {}).unibodyFace = {
    create: createFaceRenderer,
    createChest: createChestDisplayRenderer,
    drawMarvin: drawMarvinCompat,
    drawMarvinEyes,
    createMarvinTowelCanvas,
    createStudioEnv,
    createMarvinJetpack,
    animateMarvin,
    resolveSidekickTarget,
    stepSidekickFollow,
    monitorEntryPos,
  };
})();
