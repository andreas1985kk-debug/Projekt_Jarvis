// Safe Stage-1 InfoCard preview & Stage-2 Apple-Glass Floating Markdown Reader Window.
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

  function renderSpans(spans) {
    const frag = document.createDocumentFragment();
    for (const sp of spans || []) {
      if (sp.t === 'text') frag.append(sp.s);
      else if (sp.t === 'code') frag.append(el('code', { textContent: sp.s }));
      else if (sp.t === 'b') frag.append(el('strong', null, renderSpans(sp.c)));
      else if (sp.t === 'i') frag.append(el('em', null, renderSpans(sp.c)));
      else if (sp.t === 's') frag.append(el('del', null, renderSpans(sp.c)));
      else if (sp.t === 'a') frag.append(el('a', { href: sp.href, target: '_blank', rel: 'noopener noreferrer' }, renderSpans(sp.c)));
    }
    return frag;
  }

  function renderList(b) {
    const list = el(b.t);
    for (const it of b.items || []) {
      const li = el('li', null, renderSpans(it.c));
      if (it.sub) li.append(renderList(it.sub));
      list.append(li);
    }
    return list;
  }

  function renderBlocks(container, mdText) {
    const blocks = globalThis.Jarvis?.md?.blocks?.(mdText) ?? [{ t: 'p', c: [{ t: 'text', s: String(mdText || '') }] }];
    container.replaceChildren(...blocks.map((b) => {
      if (b.t === 'h') return el(`h${Math.min(3, b.level || 2)}`, null, renderSpans(b.c));
      if (b.t === 'p') return el('p', null, renderSpans(b.c));
      if (b.t === 'hr') return el('hr');
      if (b.t === 'code') return el('pre', null, el('code', { textContent: b.s }));
      if (b.t === 'quote') {
        const q = el('blockquote');
        for (const qb of b.c || []) q.append(el('p', null, renderSpans(qb.c)));
        return q;
      }
      if (b.t === 'ul' || b.t === 'ol') return renderList(b);
      if (b.t === 'table') {
        const thead = el('thead', null, el('tr', null, ...(b.head || []).map((c) => el('th', null, renderSpans(c)))));
        const tbody = el('tbody', null, ...(b.rows || []).map((row) => el('tr', null, ...row.map((c) => el('td', null, renderSpans(c))))));
        return el('table', { className: 'ub-md-table' }, thead, tbody);
      }
      if (b.t === 'src') {
        return el('div', { className: 'ub-md-sources' }, ...(b.links || []).map((l) => el('a', { href: l.href, target: '_blank', rel: 'noopener noreferrer', textContent: l.text || l.href })));
      }
      return el('p', null, renderSpans(b.c || [{ t: 'text', s: '' }]));
    }));
  }

  function createMarkdownReader(root, { onSendFollowup, onOpenExternal } = {}) {
    let mdText = '', titleText = 'Antwort & Analyse', rawMode = false, dragging = null, open = false, minimized = false;
    const titleEl = el('span', { className: 'ub-md-title', textContent: titleText });
    const rawBtn = el('button', { className: 'ub-pill-btn', type: 'button', textContent: 'Raw' });
    const copyBtn = el('button', { className: 'ub-pill-btn', type: 'button', textContent: 'Kopieren' });
    const dlBtn = el('button', { className: 'ub-pill-btn', type: 'button', textContent: '.md' });
    const bodyEl = el('div', { className: 'ub-md-body' });
    const followInput = el('input', { type: 'text', placeholder: 'Nachfrage oder direkt anpassen lassen…', maxlength: 2000 });
    const followForm = el('form', { className: 'ub-md-foot' }, followInput, el('button', { className: 'ub-pill-btn active', type: 'submit', textContent: 'Senden' }));

    const win = el('section', { className: 'ub-md-win ub-apple-glass', 'aria-label': 'Markdown-Fenster' },
      el('header', { className: 'ub-md-hdr', on: { mousedown: startDrag } },
        el('div', { className: 'ub-traffic' },
          el('button', { className: 'ub-dot close', type: 'button', title: 'Schließen', 'aria-label': 'Fenster schließen', on: { click: close } }),
          el('button', { className: 'ub-dot min', type: 'button', title: 'Als Pill minimieren', 'aria-label': 'Fenster minimieren', on: { click: minimize } }),
          el('button', { className: 'ub-dot wide', type: 'button', title: 'Breite wechseln', 'aria-label': 'Fensterbreite umschalten', on: { click: () => { win.classList.toggle('wide'); clampPos(); } } })),
        titleEl,
        el('div', { className: 'ub-md-tools' }, rawBtn, copyBtn, dlBtn)),
      bodyEl, followForm);

    const pill = el('button', { className: 'ub-md-pill ub-apple-glass', type: 'button', textContent: '📄 Analyse fortsetzen' });
    pill.addEventListener('click', () => { minimized = false; open = true; syncVisibility(); });
    root.append(win, pill);

    function clampPos(prefX, prefY) {
      const bottomPad = Math.max(48, globalThis.Jarvis?.safe?.bottom || 52);
      const w = win.offsetWidth || (win.classList.contains('wide') ? 760 : 560);
      const h = win.offsetHeight || 380;
      const curL = parseFloat(win.style.left);
      const curT = parseFloat(win.style.top);
      const x = prefX ?? (Number.isFinite(curL) ? curL : (innerWidth - w) / 2);
      const y = prefY ?? (Number.isFinite(curT) ? curT : innerHeight * 0.14);
      win.style.left = `${Math.round(Math.max(12, Math.min(innerWidth - w - 12, x)))}px`;
      win.style.top = `${Math.round(Math.max(12, Math.min(innerHeight - Math.min(h, 240) - bottomPad, y)))}px`;
    }
    function startDrag(e) {
      if (e.target.closest('button')) return;
      const r = win.getBoundingClientRect();
      dragging = { dx: e.clientX - r.left, dy: e.clientY - r.top };
    }
    addEventListener('mousemove', (e) => {
      if (!dragging) return;
      if ((e.buttons & 1) === 0) { dragging = null; return; }
      clampPos(e.clientX - dragging.dx, e.clientY - dragging.dy);
    });
    const endDrag = () => { dragging = null; };
    addEventListener('mouseup', endDrag, true);
    addEventListener('pointerup', endDrag, true);
    addEventListener('pointercancel', endDrag, true);
    addEventListener('blur', endDrag);
    addEventListener('resize', () => { if (open && !minimized) clampPos(); });

    function renderBody() {
      if (rawMode) bodyEl.replaceChildren(el('pre', { className: 'ub-md-raw', textContent: mdText }));
      else renderBlocks(bodyEl, mdText);
    }
    bodyEl.addEventListener('click', (e) => {
      const a = e.target.closest('a[href]');
      if (!a) return;
      e.preventDefault();
      onOpenExternal?.(a.href);
    });
    rawBtn.addEventListener('click', () => { rawMode = !rawMode; rawBtn.textContent = rawMode ? 'Vorschau' : 'Raw'; renderBody(); });
    copyBtn.addEventListener('click', () => {
      navigator.clipboard?.writeText(mdText).then(() => { copyBtn.textContent = 'Kopiert!'; setTimeout(() => { copyBtn.textContent = 'Kopieren'; }, 1400); }, () => {});
    });
    dlBtn.addEventListener('click', () => {
      const blob = new Blob([mdText], { type: 'text/markdown;charset=utf-8' });
      const prefix = document.documentElement.dataset.unibodyModel === 'marvin' ? 'marvin' : 'jarvis';
      const a = el('a', { href: URL.createObjectURL(blob), download: `${prefix}-antwort.md` });
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    });
    followForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const t = followInput.value.trim();
      if (!t) return;
      followInput.value = '';
      onSendFollowup?.(t);
    });

    function syncVisibility() {
      win.classList.toggle('visible', open && !minimized);
      pill.classList.toggle('visible', open && minimized);
    }
    function setContent(title, markdown, autoShow = false) {
      titleText = title || 'Antwort & Analyse';
      titleEl.textContent = titleText;
      mdText = String(markdown || '');
      renderBody();
      if (autoShow) { open = true; minimized = false; clampPos(win.style.left ? undefined : (innerWidth - 560) / 2, win.style.top ? undefined : innerHeight * 0.14); }
      syncVisibility();
    }
    function show(x, y, bodySize = 0) {
      open = true; minimized = false;
      const w = win.offsetWidth || (win.classList.contains('wide') ? 760 : 560);
      const bx = typeof x === 'number' ? (x + bodySize / 2 > innerWidth * 0.54 ? x - w - 16 : x + bodySize + 16) : innerWidth / 2 - w / 2;
      clampPos(win.style.left ? undefined : bx, win.style.top ? undefined : (typeof y === 'number' ? y - 60 : innerHeight * 0.16));
      syncVisibility();
    }
    function minimize() { if (open) { minimized = true; syncVisibility(); } }
    function close() { open = false; minimized = false; syncVisibility(); }
    function hitTest(x, y) {
      if (dragging) return true;
      const target = open && !minimized ? win : open && minimized ? pill : null;
      if (!target) return false;
      const r = target.getBoundingClientRect();
      return x >= r.left - 4 && x <= r.right + 4 && y >= r.top - 4 && y <= r.bottom + 4;
    }
    function rects() {
      const target = open && !minimized ? win : open && minimized ? pill : null;
      if (!target) return [];
      const r = target.getBoundingClientRect();
      return r.width > 0 ? [[r.left, r.top, r.width, r.height]] : [];
    }
    return { setContent, show, minimize, close, hitTest, rects, clearDrag: endDrag, hasContent: () => !!mdText.trim(), isOpen: () => open, hasFocus: () => document.activeElement === followInput };
  }

  (globalThis.Jarvis ??= {}).unibodyMd = { create: createMarkdownReader };
})();
