// Side OLED Quick Menu + Stage-1 InfoCard for Unibody MK-IV.
(() => {
  'use strict';
  const el = (tag, props, ...kids) => {
    const n = document.createElement(tag);
    for (const [k, v] of Object.entries(props || {})) {
      if (k === 'on') for (const [ev, fn] of Object.entries(v)) n.addEventListener(ev, fn);
      else if (k === 'className') n.className = v;
      else if (k === 'textContent') n.textContent = v;
      else n.setAttribute(k, String(v));
    }
    for (const c of kids) if (c) n.append(c);
    return n;
  };

  function svgIcon(pathD) {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('width', '14'); svg.setAttribute('height', '14'); svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('fill', 'none'); svg.setAttribute('stroke', 'currentColor'); svg.setAttribute('stroke-width', '2');
    svg.setAttribute('stroke-linecap', 'round'); svg.setAttribute('stroke-linejoin', 'round');
    const p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    p.setAttribute('d', pathD); svg.append(p);
    return svg;
  }

  const ACTIONS = [
    { id: 'snap', label: 'Bereich markieren & fragen', kbd: '1', path: 'M4 8V4h4M20 8V4h-4M4 16v4h4M20 16v4h-4' },
    { id: 'desktop', label: 'Desktop ein-/ausblenden', kbd: '2', path: 'M3 5h18v12H3zM8 21h8M12 17v4' },
    { id: 'ocr', label: 'Bildschirm lesen (OCR)', kbd: '3', path: 'M4 7V5h2M20 7V5h-2M4 17v2h2M20 17v2h-2M7 12h10' },
    { id: 'clipboard', label: 'Zwischenablage prüfen', kbd: '4', path: 'M9 4h6v3H9zM6 6h12v14H6z' },
    { id: 'panel', label: 'Einstellungen & Module öffnen', kbd: '5', path: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM3 12h2M19 12h2' },
    { id: 'hardware_studio', label: '3D-Hardware-Studio öffnen', kbd: '7', path: 'M12 2l9 5v10l-9 5-9-5V7z' },
    { id: 'sigh', label: 'Seufzen & Spruch (0 Token)', kbd: '8', path: 'M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z' },
    { id: 'standby', label: 'Alle in Standby', kbd: '9', path: 'M18.36 6.64a9 9 0 1 1-12.73 0M12 2v10' },
  ];

  function createMenu(root, { onAction, onSendChat, onOpenMd, onToggleClassic, onToggleLive, onToggleMute, onToggleMusic, onToggleReplyText, onSwitchClassic, onAnswer } = {}) {
    let visible = false, askActive = null, askAnswerFn = null, lastBx = innerWidth * 0.6, lastBy = innerHeight * 0.42, lastSize = 180;
    const classicBtn = el('button', { className: 'ub-pill-btn', type: 'button', textContent: 'Classic', title: 'Classic-Modus: Lokal + Piper sprechen', 'aria-label': 'Classic-Modus (Lokal + Piper) starten', 'aria-pressed': 'false' });
    const stateBtn = el('button', { className: 'ub-pill-btn', type: 'button', textContent: 'Live', title: 'Gemini Live Sprachgespräch', 'aria-label': 'Live-Modus umschalten' });
    const muteBtn = el('button', { className: 'ub-pill-btn', type: 'button', textContent: 'Ton', 'aria-label': 'Sprachausgabe stummschalten' });
    const musicBtn = el('button', { className: 'ub-pill-btn active', type: 'button', textContent: '♪ Musik', title: 'Denk-Hintergrundmusik ein/aus', 'aria-label': 'Hintergrundmusik beim Nachdenken umschalten', 'aria-pressed': 'true' });
    const textBtn = el('button', { className: 'ub-pill-btn active', type: 'button', textContent: 'Antworttext', title: 'Antworttext auf dem Bildschirm ein/aus', 'aria-label': 'Antworttext auf dem Bildschirm ein- oder ausschalten', 'aria-pressed': 'true' });
    const modelBtn = el('button', { className: 'ub-pill-btn', type: 'button', textContent: 'KI-Modell', title: 'Aktives KI-Modell durchschalten (Taste 6)', 'aria-label': 'KI-Modell wechseln' });
    const editionBtn = el('button', { className: 'ub-pill-btn', type: 'button', title: 'Zu Original Pixel-LED wechseln', 'aria-label': 'Zu Original Pixel-LED wechseln', textContent: 'Pixel' });

    classicBtn.addEventListener('click', () => onToggleClassic?.());
    stateBtn.addEventListener('click', () => onToggleLive?.());
    muteBtn.addEventListener('click', () => onToggleMute?.());
    musicBtn.addEventListener('click', () => onToggleMusic?.());
    textBtn.addEventListener('click', () => onToggleReplyText?.());
    modelBtn.addEventListener('click', () => onAction?.('model_cycle'));
    editionBtn.addEventListener('click', () => onSwitchClassic?.());

    const input = el('input', { type: 'text', placeholder: 'Befehl, App oder Frage…', maxlength: 2000, 'aria-label': 'Befehl oder Frage an Assistent' });
    const form = el('form', { className: 'ub-chat-form' }, input,
      el('button', { className: 'ub-send-btn', type: 'submit', title: 'Senden', 'aria-label': 'Nachricht senden' }, svgIcon('M5 12h14M13 5l7 7-7 7')));
    input.addEventListener('pointerdown', () => { if (document.activeElement !== input) input.focus(); });
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const t = input.value.trim();
      if (!t) return;
      input.value = '';
      onSendChat?.(t);
    });

    const infoTitle = el('span', { className: 'ub-info-title', textContent: 'J.A.R.V.I.S.' });
    const infoPreview = el('div', { className: 'ub-info-preview', textContent: '' });
    const openMdBtn = el('button', { className: 'ub-pill-btn active', type: 'button', textContent: '.md Fenster' });
    openMdBtn.addEventListener('click', () => onOpenMd?.());
    const infoCard = el('div', { className: 'ub-info-card' }, el('div', { className: 'ub-info-top' }, infoTitle, openMdBtn), infoPreview);

    const rows = ACTIONS.map((a) => el('button', {
      className: 'ub-action-row', type: 'button',
      on: { click: () => onAction?.(a.id) },
    }, el('span', { className: 'ub-action-left' }, el('span', { className: 'ub-action-ico' }, svgIcon(a.path)), el('span', { textContent: a.label })),
    el('kbd', { className: 'ub-kbd', textContent: a.kbd })));

    const panel = el('aside', { className: 'ub-menu ub-apple-glass', 'aria-label': 'Jarvis Schnellmenü' },
      el('div', { className: 'ub-menu-hdr' }, classicBtn, stateBtn, muteBtn, musicBtn, textBtn, modelBtn, editionBtn),
      form, infoCard, el('div', { className: 'ub-action-list' }, ...rows));
    const askText = el('p', { className: 'ub-ask-text' });
    const askInput = el('input', { className: 'ub-ask-input', type: 'text', maxlength: 2000, 'aria-label': 'Eingabe für Rückfrage' });
    askInput.addEventListener('pointerdown', () => { if (document.activeElement !== askInput) askInput.focus(); });
    const askBtns = el('div', { className: 'ub-ask-btns' });
    const askForm = el('form', { className: 'ub-ask-card ub-apple-glass', role: 'dialog', 'aria-label': 'Freigabe oder Rückfrage' }, askText, askInput, askBtns);
    const s1Title = el('span', { className: 'ub-info-title' }), s1Text = el('div', { className: 'ub-info-preview' });
    const s1Open = el('button', { className: 'ub-pill-btn active', type: 'button', textContent: 'Öffnen', on: { click: () => { s1Card.classList.remove('visible'); onOpenMd?.(); } } });
    const s1Close = el('button', { className: 'ub-pill-btn', type: 'button', textContent: '×', title: 'Ausblenden', 'aria-label': 'Vorschau schließen', on: { click: () => s1Card.classList.remove('visible') } });
    const s1Card = el('div', { className: 'ub-stage1 ub-apple-glass', role: 'status', 'aria-label': 'Antwort-Vorschau' },
      el('div', { className: 'ub-info-top' }, s1Title, el('span', { className: 'ub-md-tools' }, s1Open, s1Close)), s1Text);
    root.append(panel, askForm, s1Card);

    askForm.addEventListener('submit', (e) => {
      e.preventDefault();
      if (!askActive) return;
      const fn = askAnswerFn, id = askActive.id, val = askInput.value;
      setAsk(null);
      fn?.(id, val);
    });
    askForm.addEventListener('keydown', (e) => {
      if (!askActive) return;
      if (e.key === 'Escape') {
        e.preventDefault(); e.stopPropagation();
        const deny = askBtns.querySelector('.ub-ask-btn.danger');
        if (deny) deny.click();
        else { const id = askActive.id, fn = askAnswerFn; setAsk(null); fn?.(id, null); }
        return;
      }
      if (!askInput.hidden && e.target === askInput) return;
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        const btns = [...askBtns.querySelectorAll('button')];
        if (btns.length < 2) return;
        e.preventDefault();
        const idx = btns.indexOf(document.activeElement);
        const next = idx < 0 ? 0 : (idx + (e.key === 'ArrowRight' ? 1 : -1) + btns.length) % btns.length;
        btns[next]?.focus();
      } else if (/^[yj]$/i.test(e.key)) {
        const allow = askBtns.querySelector('.ub-ask-btn.primary') || askBtns.querySelector('button');
        if (allow) { e.preventDefault(); allow.click(); }
      } else if (/^n$/i.test(e.key)) {
        const deny = askBtns.querySelector('.ub-ask-btn.danger');
        if (deny) { e.preventDefault(); deny.click(); }
      }
    });
    panel.addEventListener('keydown', (e) => {
      if (e.target === input || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === '6') { e.preventDefault(); onAction?.('model_cycle'); return; }
      const hit = ACTIONS.find((a) => a.kbd === e.key);
      if (hit) { e.preventDefault(); onAction?.(hit.id); }
    });

    const clampBox = (elBox, bx, by, bodySize, w, h) => {
      const bot = Math.max(48, globalThis.Jarvis?.safe?.bottom || 52);
      const openLeft = bx + bodySize / 2 > innerWidth * 0.56;
      const x = openLeft ? Math.max(12, bx - w - 14) : Math.min(innerWidth - w - 12, bx + bodySize + 14);
      const y = Math.max(12, Math.min(innerHeight - h - bot, by - h * 0.2));
      elBox.style.left = `${Math.round(x)}px`;
      elBox.style.top = `${Math.round(y)}px`;
    };
    function positionBeside(bx, by, bodySize) {
      if (typeof bx === 'number' && typeof by === 'number') { lastBx = bx; lastBy = by; if (typeof bodySize === 'number') lastSize = bodySize; }
      if (visible) clampBox(panel, lastBx, lastBy, lastSize, 326, panel.offsetHeight || 420);
      if (askActive) clampBox(askForm, lastBx, lastBy, lastSize, 360, askForm.offsetHeight || 160);
      if (s1Card.classList.contains('visible')) clampBox(s1Card, lastBx, lastBy, lastSize, 290, s1Card.offsetHeight || 110);
    }

    function setMeta({ stateText, live, voiceMode, muted, music, replyText, modelName, multiEdition, assistantName }) {
      const mOn = music !== false, tOn = replyText !== false, isClassic = voiceMode !== 'live';
      classicBtn.classList.toggle('active', isClassic);
      classicBtn.setAttribute('aria-pressed', String(isClassic));
      stateBtn.textContent = live ? '● Live' : (isClassic ? 'Live' : (stateText || 'Live'));
      stateBtn.classList.toggle('active', !!live);
      muteBtn.classList.toggle('muted', !!muted);
      muteBtn.textContent = muted ? 'Stumm' : 'Ton';
      musicBtn.classList.toggle('active', mOn);
      musicBtn.classList.toggle('muted', !mOn);
      musicBtn.setAttribute('aria-pressed', String(mOn));
      musicBtn.textContent = mOn ? '♪ Musik' : 'Musik Aus';
      textBtn.classList.toggle('active', tOn);
      textBtn.classList.toggle('muted', !tOn);
      textBtn.setAttribute('aria-pressed', String(tOn));
      textBtn.textContent = tOn ? 'Antworttext An' : 'Antworttext Aus';
      modelBtn.textContent = modelName ? String(modelName).slice(0, 14) : 'KI-Modell';
      editionBtn.style.display = multiEdition === false ? 'none' : '';
      if (assistantName) {
        panel.setAttribute('aria-label', `${assistantName} Schnellmenü`);
        if (!infoCard.classList.contains('visible')) infoTitle.textContent = assistantName;
      }
    }

    function setSummary(title, preview, showStage1 = false, bx, by, bodySize) {
      if (typeof bx === 'number' && typeof by === 'number') { lastBx = bx; lastBy = by; if (typeof bodySize === 'number') lastSize = bodySize; }
      const clean = String(preview || '').replace(/\s+/g, ' ').trim();
      infoTitle.textContent = title || 'Antwort';
      infoPreview.textContent = clean;
      infoCard.classList.toggle('visible', !!clean);
      s1Title.textContent = infoTitle.textContent;
      s1Text.textContent = clean;
      const on = !!(showStage1 && clean && !visible);
      s1Card.classList.toggle('visible', on);
      if (on) clampBox(s1Card, lastBx, lastBy, lastSize, 290, s1Card.offsetHeight || 110);
    }

    function setAsk(msg, replyFn, bx = lastBx, by = lastBy, bodySize = lastSize) {
      askActive = msg || null;
      askAnswerFn = replyFn || onAnswer || null;
      if (!askActive) { askForm.classList.remove('visible'); askInput.value = ''; return; }
      if (typeof bx === 'number' && typeof by === 'number') { lastBx = bx; lastBy = by; if (typeof bodySize === 'number') lastSize = bodySize; }
      if (visible) { visible = false; panel.classList.remove('visible'); }
      s1Card.classList.remove('visible');
      askText.textContent = askActive.prompt || askActive.placeholder || 'Bestätigung erforderlich';
      const choices = Array.isArray(askActive.choices) ? askActive.choices : [];
      askInput.hidden = choices.length > 0;
      askInput.type = askActive.mask ? 'password' : 'text';
      askInput.placeholder = askActive.placeholder || 'Antwort eingeben…';
      askInput.value = askActive.value || '';
      const isDeny = (c) => /nicht\s+erlauben|abbrechen|ablehnen|don.?t|^no$|^nein$|cancel/i.test(c);
      const isAllow = (c) => /dauerhaft|immer|allow\s+always|einmal|diesmal|erlauben|allow$/i.test(c);
      const cls = (c) => (isDeny(c) ? 'danger' : isAllow(c) ? 'primary' : '');
      const buttons = choices.length
        ? choices.map((c) => el('button', { type: 'button', className: `ub-ask-btn ${cls(c)}`, textContent: c, on: { click: () => { const id = askActive.id, fn = askAnswerFn, val = askActive.returnChoice ? c : (isDeny(c) ? null : c); setAsk(null); fn?.(id, val); } } }))
        : [el('button', { type: 'button', className: 'ub-ask-btn danger', textContent: 'Abbrechen', on: { click: () => { const id = askActive.id, fn = askAnswerFn; setAsk(null); fn?.(id, null); } } }), el('button', { type: 'submit', className: 'ub-ask-btn primary', textContent: 'OK' })];
      askBtns.replaceChildren(...buttons);
      askForm.classList.add('visible');
      clampBox(askForm, lastBx, lastBy, lastSize, 360, askForm.offsetHeight || 160);
      requestAnimationFrame(() => { if (askActive) clampBox(askForm, lastBx, lastBy, lastSize, 360, askForm.offsetHeight || 160); });
      if (!choices.length) setTimeout(() => askInput?.focus(), 20);
    }

    function setVisible(on, bx, by, bodySize) {
      visible = !!on;
      if (visible) { s1Card.classList.remove('visible'); positionBeside(bx, by, bodySize); setTimeout(() => input.focus(), 20); }
      panel.classList.toggle('visible', visible);
    }
    const inBox = (elBox, x, y) => { const r = elBox.getBoundingClientRect(); return r.width > 0 && x >= r.left - 6 && x <= r.right + 6 && y >= r.top - 6 && y <= r.bottom + 6; };
    const hitTest = (x, y) => !!((visible && inBox(panel, x, y)) || (askActive && inBox(askForm, x, y)) || (s1Card.classList.contains('visible') && inBox(s1Card, x, y)));
    const rects = () => [visible && panel, askActive && askForm, s1Card.classList.contains('visible') && s1Card].filter(Boolean).map((n) => { const r = n.getBoundingClientRect(); return [r.left, r.top, r.width, r.height]; }).filter((r) => r[2] > 0);
    const hasFocus = () => document.activeElement === input || (!!askActive && (document.activeElement === askInput || askBtns.contains(document.activeElement)));
    const wantsTyping = () => document.activeElement === input || (!!askActive && (!askInput.hidden || askForm.contains(document.activeElement)));
    return { setMeta, setSummary, setVisible, setAsk, positionBeside, hitTest, rects, isOpen: () => visible || !!askActive, isAskOpen: () => !!askActive, hasVisible: () => visible || !!askActive || s1Card.classList.contains('visible'), hasFocus, wantsTyping, focusInput: () => input.focus() };
  }

  (globalThis.Jarvis ??= {}).unibodyMenu = { create: createMenu };
})();
