// Shared colored brand icons (SVG badges + Three.js 3D Sprite textures) for Connectors, Providers, MCPs & Skills.
(() => {
  const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  const BRANDS = {
    gdrive: {
      color: '#34a853', label: 'Google Drive',
      svg: '<polygon points="12,3 20.5,17.5 16.5,17.5 8.5,3.5" fill="#fbbc05"/><polygon points="3.5,17.5 12,3 15,8.2 7.5,21" fill="#34a853"/><polygon points="6.5,21 20.5,17.5 17.5,21 6.5,21" fill="#4285f4"/>',
      draw(c, r) {
        const s = r * 0.62;
        c.beginPath(); c.moveTo(0, -s); c.lineTo(s * 0.9, s * 0.55); c.lineTo(s * 0.35, s * 0.55); c.lineTo(-s * 0.32, -s * 0.55); c.closePath(); c.fillStyle = '#fbbc05'; c.fill();
        c.beginPath(); c.moveTo(-s * 0.9, s * 0.55); c.lineTo(-s * 0.05, -s); c.lineTo(s * 0.25, -s * 0.42); c.lineTo(-s * 0.45, s * 0.85); c.closePath(); c.fillStyle = '#34a853'; c.fill();
        c.beginPath(); c.moveTo(-s * 0.45, s * 0.85); c.lineTo(s * 0.9, s * 0.55); c.lineTo(s * 0.55, s * 0.85); c.closePath(); c.fillStyle = '#4285f4'; c.fill();
      },
    },
    gcal: {
      color: '#4285f4', label: 'Google Kalender',
      svg: '<rect x="3.5" y="4.5" width="17" height="16" rx="2.5" fill="#18222d" stroke="#4285f4" stroke-width="1.8"/><path d="M3.5 9h17" stroke="#fbbc05" stroke-width="1.6"/><path d="M8 3v3M16 3v3" stroke="#34a853" stroke-width="1.8" stroke-linecap="round"/><text x="12" y="17" text-anchor="middle" fill="#e8fffa" font-size="7" font-weight="700" font-family="monospace">31</text>',
      draw(c, r) {
        const s = r * 0.56;
        c.strokeStyle = '#4285f4'; c.lineWidth = r * 0.16; c.strokeRect(-s, -s * 0.85, s * 2, s * 1.75);
        c.fillStyle = '#fbbc05'; c.fillRect(-s, -s * 0.85, s * 2, s * 0.42);
        c.fillStyle = '#e8fffa'; c.font = `700 ${Math.round(r * 0.52)}px monospace`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('31', 0, r * 0.16);
      },
    },
    gmail: {
      color: '#ea4335', label: 'Gmail',
      svg: '<rect x="3" y="5" width="18" height="14" rx="2.5" fill="#18222d" stroke="#ea4335" stroke-width="1.8"/><path d="M4 7l8 6 8-6" fill="none" stroke="#ea4335" stroke-width="2.1" stroke-linecap="round"/><path d="M4 18V7M20 18V7" stroke="#fbbc05" stroke-width="1.6"/>',
      draw(c, r) {
        const w = r * 1.15, h = r * 0.82;
        c.lineWidth = r * 0.2; c.lineCap = 'round'; c.lineJoin = 'round';
        c.strokeStyle = '#ea4335'; c.strokeRect(-w / 2, -h / 2, w, h);
        c.beginPath(); c.moveTo(-w * 0.44, -h * 0.32); c.lineTo(0, h * 0.16); c.lineTo(w * 0.44, -h * 0.32); c.stroke();
      },
    },
    github: {
      color: '#e2e8f0', label: 'GitHub',
      svg: '<circle cx="12" cy="12" r="9" fill="#0f172a" stroke="#e2e8f0" stroke-width="1.6"/><path d="M9 17.5c-3 .9-3-1.5-4.2-1.8m8.4 3.6v-2.4c0-.7.2-1.3.6-1.7 2-.2 4.1-1 4.1-4.5 0-1-.3-1.8-1-2.5.1-.3.4-1.3-.1-2.6 0 0-.8-.3-2.6.9a9 9 0 0 0-4.6 0C7.8 5 7 5.3 7 5.3c-.5 1.3-.2 2.3-.1 2.6-.7.7-1 1.5-1 2.5 0 3.5 2.1 4.3 4.1 4.5.3.3.5.8.6 1.5v2.9" fill="none" stroke="#e2e8f0" stroke-width="1.5" stroke-linecap="round"/>',
      draw(c, r) {
        c.strokeStyle = '#e2e8f0'; c.lineWidth = r * 0.15;
        c.beginPath(); c.arc(0, 0, r * 0.56, 0, Math.PI * 2); c.stroke();
        c.fillStyle = '#e2e8f0'; c.font = `700 ${Math.round(r * 0.56)}px monospace`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('GH', 0, 1);
      },
    },
    linear: {
      color: '#5e6ad2', label: 'Linear',
      svg: '<circle cx="12" cy="12" r="8.5" fill="#1e2248" stroke="#5e6ad2" stroke-width="1.8"/><path d="M5.2 14.5l4.3 4.3M4.5 11l8.5 8.5M6.2 7.8l10 10" stroke="#a5b4fc" stroke-width="1.8" stroke-linecap="round"/>',
      draw(c, r) {
        c.strokeStyle = '#818cf8'; c.lineWidth = r * 0.16; c.lineCap = 'round';
        [-0.25, 0, 0.25].forEach((k) => { c.beginPath(); c.moveTo(-r * 0.45, k * r + r * 0.2); c.lineTo(r * 0.35, k * r - r * 0.25); c.stroke(); });
      },
    },
    notion: {
      color: '#ffffff', label: 'Notion',
      svg: '<rect x="4" y="4" width="16" height="16" rx="3" fill="#14181f" stroke="#f8fafc" stroke-width="1.6"/><path d="M8.5 16.5V7.5L15.5 16.5V7.5" fill="none" stroke="#ffffff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>',
      draw(c, r) {
        const s = r * 0.42;
        c.strokeStyle = '#ffffff'; c.lineWidth = r * 0.17; c.lineCap = 'round'; c.lineJoin = 'round';
        c.beginPath(); c.moveTo(-s, s); c.lineTo(-s, -s); c.lineTo(s, s); c.lineTo(s, -s); c.stroke();
      },
    },
    slack: {
      color: '#e01e5a', label: 'Slack',
      svg: '<path d="M8 4v16M16 4v16" stroke="#36c5f0" stroke-width="2.4" stroke-linecap="round"/><path d="M4 8h16M4 16h16" stroke="#e01e5a" stroke-width="2.4" stroke-linecap="round"/><circle cx="16" cy="8" r="2" fill="#2eb67d"/><circle cx="8" cy="16" r="2" fill="#ecb22e"/>',
      draw(c, r) {
        const s = r * 0.55, d = r * 0.22;
        c.lineWidth = r * 0.16; c.lineCap = 'round';
        c.strokeStyle = '#36c5f0'; c.beginPath(); c.moveTo(-d, -s); c.lineTo(-d, s); c.moveTo(d, -s); c.lineTo(d, s); c.stroke();
        c.strokeStyle = '#e01e5a'; c.beginPath(); c.moveTo(-s, -d); c.lineTo(s, -d); c.moveTo(-s, d); c.lineTo(s, d); c.stroke();
      },
    },
    figma: {
      color: '#a259ff', label: 'Figma',
      svg: '<circle cx="9.5" cy="6.5" r="2.6" fill="#f24e1e"/><circle cx="14.5" cy="6.5" r="2.6" fill="#ff7262"/><circle cx="9.5" cy="12" r="2.6" fill="#a259ff"/><circle cx="14.5" cy="12" r="2.6" fill="#1abcfe"/><circle cx="9.5" cy="17.5" r="2.6" fill="#0acf83"/>',
      draw(c, r) {
        const o = r * 0.24, rad = r * 0.2;
        [[-o, -o * 1.3, '#f24e1e'], [o, -o * 1.3, '#ff7262'], [-o, 0, '#a259ff'], [o, 0, '#1abcfe'], [-o, o * 1.3, '#0acf83']]
          .forEach(([x, y, col]) => { c.beginPath(); c.arc(x, y, rad, 0, Math.PI * 2); c.fillStyle = col; c.fill(); });
      },
    },
    claude: {
      color: '#f97316', label: 'Claude',
      svg: '<circle cx="12" cy="12" r="4" fill="#f97316"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.2 2.2M16.5 16.5l2.2 2.2M18.7 5.3l-2.2 2.2M7.5 16.5l-2.2 2.2" stroke="#fb923c" stroke-width="2" stroke-linecap="round"/>',
      draw(c, r) {
        c.strokeStyle = '#fb923c'; c.lineWidth = r * 0.14; c.lineCap = 'round';
        for (let i = 0; i < 8; i++) {
          const a = (i * Math.PI) / 4;
          c.beginPath(); c.moveTo(Math.cos(a) * r * 0.22, Math.sin(a) * r * 0.22); c.lineTo(Math.cos(a) * r * 0.62, Math.sin(a) * r * 0.62); c.stroke();
        }
        c.beginPath(); c.arc(0, 0, r * 0.22, 0, Math.PI * 2); c.fillStyle = '#f97316'; c.fill();
      },
    },
    gemini: {
      color: '#38bdf8', label: 'Gemini',
      svg: '<path d="M12 2.5C13.2 8.2 15.8 10.8 21.5 12c-5.7 1.2-8.3 3.8-9.5 9.5C10.8 15.8 8.2 13.2 2.5 12 8.2 10.8 10.8 8.2 12 2.5z" fill="#38bdf8"/>',
      draw(c, r) {
        const s = r * 0.68, q = r * 0.18;
        c.beginPath(); c.moveTo(0, -s); c.quadraticCurveTo(q, -q, s, 0); c.quadraticCurveTo(q, q, 0, s); c.quadraticCurveTo(-q, q, -s, 0); c.quadraticCurveTo(-q, -q, 0, -s);
        c.fillStyle = '#38bdf8'; c.fill();
      },
    },
    codex: {
      color: '#c084fc', label: 'Codex',
      svg: '<rect x="3.5" y="4.5" width="17" height="15" rx="3" fill="#1e1233" stroke="#c084fc" stroke-width="1.6"/><path d="M9 9.5L6.5 12 9 14.5M15 9.5l2.5 2.5L15 14.5M13 8.5l-2 7" fill="none" stroke="#e9d5ff" stroke-width="1.7" stroke-linecap="round"/>',
      draw(c, r) {
        c.fillStyle = '#c084fc'; c.font = `700 ${Math.round(r * 0.56)}px monospace`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('</>', 0, 1);
      },
    },
    ollama: {
      color: '#22c55e', label: 'Lokal / Ollama',
      svg: '<rect x="5" y="5" width="14" height="14" rx="4" fill="#072213" stroke="#22c55e" stroke-width="1.8"/><circle cx="9.5" cy="11" r="1.4" fill="#78ffe2"/><circle cx="14.5" cy="11" r="1.4" fill="#78ffe2"/><path d="M9.5 15h5" stroke="#22c55e" stroke-width="1.7" stroke-linecap="round"/>',
      draw(c, r) {
        const s = r * 0.52;
        c.strokeStyle = '#22c55e'; c.lineWidth = r * 0.14; c.strokeRect(-s, -s, s * 2, s * 2);
        c.fillStyle = '#78ffe2'; c.beginPath(); c.arc(-s * 0.4, -s * 0.1, r * 0.1, 0, Math.PI * 2); c.arc(s * 0.4, -s * 0.1, r * 0.1, 0, Math.PI * 2); c.fill();
      },
    },
    filesystem: {
      color: '#f59e0b', label: 'Dateisystem',
      svg: '<path d="M3.5 6.5h6l2 2H20.5v10h-17z" fill="#2a1d06" stroke="#f59e0b" stroke-width="1.8" stroke-linejoin="round"/>',
      draw(c, r) {
        const w = r * 0.95, h = r * 0.68;
        c.fillStyle = '#f59e0b'; c.beginPath(); c.moveTo(-w / 2, -h / 2); c.lineTo(-w * 0.08, -h / 2); c.lineTo(w * 0.08, -h * 0.25); c.lineTo(w / 2, -h * 0.25); c.lineTo(w / 2, h / 2); c.lineTo(-w / 2, h / 2); c.closePath(); c.fill();
      },
    },
    brave: {
      color: '#fb923c', label: 'Web-Suche',
      svg: '<circle cx="12" cy="12" r="8.5" fill="none" stroke="#fb923c" stroke-width="1.8"/><ellipse cx="12" cy="12" rx="3.8" ry="8.5" fill="none" stroke="#fdba74" stroke-width="1.4"/><path d="M4 12h16" stroke="#fb923c" stroke-width="1.5"/>',
      draw(c, r) {
        c.strokeStyle = '#fb923c'; c.lineWidth = r * 0.14;
        c.beginPath(); c.arc(0, 0, r * 0.56, 0, Math.PI * 2); c.stroke();
        c.beginPath(); c.moveTo(-r * 0.56, 0); c.lineTo(r * 0.56, 0); c.stroke();
      },
    },
    chrome: {
      color: '#4285f4', label: 'Chrome',
      svg: '<circle cx="12" cy="12" r="8.5" fill="#18222d" stroke="#fbbc05" stroke-width="2.1"/><path d="M4.5 9.5A8.5 8.5 0 0 1 19.5 9.5H12z" fill="#ea4335"/><path d="M4.5 9.5A8.5 8.5 0 0 0 11 20.4L13.5 14z" fill="#34a853"/><circle cx="12" cy="12" r="3.6" fill="#4285f4" stroke="#e8fffa" stroke-width="1.2"/>',
      draw(c, r) {
        c.lineWidth = r * 0.24;
        [[-2.1, 0, '#ea4335'], [0, 2.1, '#fbbc05'], [2.1, 4.2, '#34a853']].forEach(([a, b, col]) => {
          c.strokeStyle = col; c.beginPath(); c.arc(0, 0, r * 0.48, a, b); c.stroke();
        });
        c.fillStyle = '#4285f4'; c.beginPath(); c.arc(0, 0, r * 0.24, 0, Math.PI * 2); c.fill();
      },
    },
    apps: {
      color: '#a78bfa', label: 'PC-Apps',
      svg: '<rect x="3.5" y="4.5" width="17" height="13" rx="2" fill="#18122b" stroke="#a78bfa" stroke-width="1.8"/><path d="M8.5 20.5h7M12 17.5v3" stroke="#a78bfa" stroke-width="1.8" stroke-linecap="round"/>',
      draw(c, r) {
        c.strokeStyle = '#a78bfa'; c.lineWidth = r * 0.14;
        c.strokeRect(-r * 0.52, -r * 0.36, r * 1.04, r * 0.72);
      },
    },
    notebooklm: {
      color: '#2dd4bf', label: 'NotebookLM',
      svg: '<path d="M4 16a8 8 0 0 1 16 0M7 16a5 5 0 0 1 10 0M10 16a2 2 0 0 1 4 0" fill="none" stroke="#2dd4bf" stroke-width="1.9" stroke-linecap="round"/>',
      draw(c, r) {
        c.strokeStyle = '#2dd4bf'; c.lineWidth = r * 0.15; c.lineCap = 'round';
        [0.58, 0.36].forEach((k) => { c.beginPath(); c.arc(0, r * 0.25, r * k, Math.PI, 0); c.stroke(); });
      },
    },
    gkeep: {
      color: '#fbbc04', label: 'Google Notiz',
      svg: '<rect x="5" y="3.5" width="14" height="17" rx="2.5" fill="#2a2208" stroke="#fbbc04" stroke-width="1.8"/><path d="M9.5 11.2a2.5 2.5 0 1 1 5 0c0 1-.6 1.6-1.1 2.1-.3.3-.4.7-.4 1.2h-2c0-.5-.1-.9-.4-1.2-.5-.5-1.1-1.1-1.1-2.1z" fill="#fde047"/><path d="M10.5 16.5h3" stroke="#fbbc04" stroke-width="1.6" stroke-linecap="round"/>',
      draw(c, r) {
        const w = r * 0.84, h = r * 1.04;
        c.strokeStyle = '#fbbc04'; c.lineWidth = r * 0.14; c.strokeRect(-w / 2, -h / 2, w, h);
        c.fillStyle = '#fde047'; c.beginPath(); c.arc(0, -r * 0.08, r * 0.22, 0, Math.PI * 2); c.fill();
      },
    },
    skill: {
      color: '#38bdf8', label: 'Skill / Plugin',
      svg: '<path d="M12 3l2.2 4.8 5.3.7-3.9 3.7 1 5.3L12 15l-4.6 2.5 1-5.3L4.5 8.5l5.3-.7z" fill="#0d2638" stroke="#38bdf8" stroke-width="1.7" stroke-linejoin="round"/>',
      draw(c, r) {
        c.fillStyle = '#38bdf8'; c.beginPath(); c.arc(0, 0, r * 0.42, 0, Math.PI * 2); c.fill();
        c.fillStyle = '#051214'; c.font = `700 ${Math.round(r * 0.45)}px monospace`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('★', 0, 1);
      },
    },
    bayern: {
      color: '#ef4444', label: 'Live-Gadget',
      svg: '<circle cx="12" cy="12" r="8.5" fill="#2a0a0d" stroke="#ef4444" stroke-width="1.8"/><circle cx="12" cy="12" r="4.5" fill="none" stroke="#f8fafc" stroke-width="1.4"/><circle cx="12" cy="12" r="1.8" fill="#38bdf8"/>',
      draw(c, r) {
        c.fillStyle = '#ef4444'; c.beginPath(); c.arc(0, 0, r * 0.56, 0, Math.PI * 2); c.fill();
        c.strokeStyle = '#ffffff'; c.lineWidth = r * 0.14; c.beginPath(); c.arc(0, 0, r * 0.34, 0, Math.PI * 2); c.stroke();
        c.fillStyle = '#38bdf8'; c.beginPath(); c.arc(0, 0, r * 0.16, 0, Math.PI * 2); c.fill();
      },
    },
    'ai-memory': {
      color: '#34d399', label: 'AI Memory',
      svg: '<circle cx="12" cy="12" r="8.5" fill="#06221b" stroke="#34d399" stroke-width="1.8"/><circle cx="9" cy="10" r="1.6" fill="#6ee7b7"/><circle cx="15" cy="10" r="1.6" fill="#6ee7b7"/><path d="M8.5 14.5h7" stroke="#34d399" stroke-width="1.7" stroke-linecap="round"/>',
      draw(c, r) {
        c.strokeStyle = '#34d399'; c.lineWidth = r * 0.15; c.beginPath(); c.arc(0, 0, r * 0.54, 0, Math.PI * 2); c.stroke();
        c.fillStyle = '#6ee7b7'; c.beginPath(); c.arc(-r * 0.2, -r * 0.1, r * 0.12, 0, Math.PI * 2); c.arc(r * 0.2, -r * 0.1, r * 0.12, 0, Math.PI * 2); c.fill();
      },
    },
    'project-todos': {
      color: '#38bdf8', label: 'Auftrags-Tracker',
      svg: '<rect x="4" y="4" width="16" height="16" rx="3" fill="#082032" stroke="#38bdf8" stroke-width="1.8"/><path d="M8 12l2.5 2.5L16 9" fill="none" stroke="#78ffe2" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>',
      draw(c, r) {
        const s = r * 0.5;
        c.strokeStyle = '#38bdf8'; c.lineWidth = r * 0.14; c.strokeRect(-s, -s, s * 2, s * 2);
        c.strokeStyle = '#78ffe2'; c.beginPath(); c.moveTo(-s * 0.45, 0); c.lineTo(-s * 0.1, s * 0.35); c.lineTo(s * 0.5, -s * 0.35); c.stroke();
      },
    },
    hub: {
      color: '#78ffe2', label: 'Jarvis Hub',
      svg: '<circle cx="12" cy="12" r="8" fill="#06221e" stroke="#78ffe2" stroke-width="1.8"/><circle cx="12" cy="12" r="3" fill="#78ffe2"/>',
      draw(c, r) {
        c.strokeStyle = '#78ffe2'; c.lineWidth = r * 0.15; c.beginPath(); c.arc(0, 0, r * 0.54, 0, Math.PI * 2); c.stroke();
        c.fillStyle = '#78ffe2'; c.beginPath(); c.arc(0, 0, r * 0.24, 0, Math.PI * 2); c.fill();
      },
    },
    default: {
      color: '#2dd4bf', label: 'Konnektor',
      svg: '<circle cx="12" cy="12" r="7.5" fill="#072226" stroke="#2dd4bf" stroke-width="1.8"/><path d="M9 12h6M12 9v6" stroke="#78ffe2" stroke-width="1.8" stroke-linecap="round"/>',
      draw(c, r) {
        c.strokeStyle = '#2dd4bf'; c.lineWidth = r * 0.16; c.beginPath(); c.moveTo(-r * 0.35, 0); c.lineTo(r * 0.35, 0); c.moveTo(0, -r * 0.35); c.lineTo(0, r * 0.35); c.stroke();
      },
    },
  };

  function matchKey(id = '', kind = '') {
    const s = String(id || '').toLowerCase();
    if (s.includes('gdrive') || s.includes('google-drive') || s.includes('google_drive') || s === 'drive' || s === 'google drive') return 'gdrive';
    if (s.includes('gkeep') || s.includes('keep') || s.includes('notiz')) return 'gkeep';
    if (s.includes('gcal') || s.includes('calendar') || s.includes('kalender')) return 'gcal';
    if (s.includes('gmail') || s.includes('mail')) return 'gmail';
    if (s.includes('github') || s.includes('git')) return 'github';
    if (s.includes('linear')) return 'linear';
    if (s.includes('notion')) return 'notion';
    if (s.includes('slack')) return 'slack';
    if (s.includes('figma')) return 'figma';
    if (s.includes('claude') || s.includes('anthropic')) return 'claude';
    if (s.includes('gemini')) return 'gemini';
    if (s.includes('codex') || s.includes('openai') || s.includes('chatgpt')) return 'codex';
    if (s.includes('ollama') || s.includes('local') || s.includes('srv-') || s.includes('qwen') || s.includes('lmstudio')) return 'ollama';
    if (s.includes('filesystem') || s.includes('files') || s.includes('folder')) return 'filesystem';
    if (s.includes('chrome') || s.includes('browser') || s.includes('url') || s.includes('tab')) return 'chrome';
    if (s.includes('apps') || s.includes('window') || s.includes('screen') || s === 'pc') return 'apps';
    if (s.includes('brave') || s.includes('search') || s.includes('web')) return 'brave';
    if (s.includes('nlm') || s.includes('notebook')) return 'notebooklm';
    if (s.includes('hub') || s.includes('core') || s.includes('gate') || s.includes('jarvis')) return 'hub';
    if (s.includes('bayern') || kind === 'gadget') return 'bayern';
    if (s.includes('ai-memory') || s.includes('memory')) return 'ai-memory';
    if (s.includes('project-todos') || s.includes('todo') || s.includes('tracker')) return 'project-todos';
    if (kind === 'skill' || s.startsWith('skill-')) return 'skill';
    return 'default';
  }

  function metaOf(id, kind = '') {
    return BRANDS[matchKey(id, kind)] || BRANDS.default;
  }

  function iconSvg(id, size = 16, kind = '') {
    const m = metaOf(id, kind);
    return `<svg class="brand-ico" viewBox="0 0 24 24" width="${Number(size)}" height="${Number(size)}" aria-hidden="true" style="flex:none;vertical-align:middle">${m.svg}</svg>`;
  }

  function spriteCanvas(id, status = 'green', kind = '') {
    const key = matchKey(id, kind);
    const m = BRANDS[key] || BRANDS.default;
    const cv = document.createElement('canvas');
    cv.width = cv.height = 128;
    const c = cv.getContext('2d');
    const off = status === 'gray' || status === 'slate';
    const err = status === 'red';
    c.save();
    c.translate(64, 64);
    c.globalAlpha = off ? 0.45 : 1;
    c.beginPath(); c.arc(0, 0, 52, 0, Math.PI * 2);
    c.fillStyle = 'rgba(6, 20, 24, 0.92)'; c.fill();
    c.lineWidth = 6;
    c.strokeStyle = err ? '#ffb4a8' : off ? '#64748b' : m.color;
    c.stroke();
    m.draw(c, 50);
    c.restore();
    return cv;
  }

  window.JarvisBrands = { matchKey, metaOf, iconSvg, spriteCanvas, esc };
})();
