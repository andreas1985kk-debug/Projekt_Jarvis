// Curated connector (MCP) & skill catalogs plus non-destructive skill enable/disable helpers.
import os from 'node:os';
import path from 'node:path';
import { GOOGLE_DRIVE_MCP_PRESET } from './mcp.mjs';
import { BLOCK, checkMcpServer } from './safety.mjs';

const NPX = 'npx';
const LA = process.env.LOCALAPPDATA || path.join(os.homedir(), 'AppData', 'Local');

/** Ready-to-add popular MCP integrations rendered with brand colors & icons in Jarvis UI. */
export const CONNECTOR_CATALOG = [
  {
    id: 'chrome-devtools', label: 'Chrome DevTools', brand: 'chrome', color: '#4285f4', category: 'Browser & Keep',
    summary: 'Chrome-Browser fernsteuern & Google Notizen (keep.google.com) oder NotebookLM im Browser nutzen (persistentes Profil).',
    where: `${NPX} -y chrome-devtools-mcp@latest`,
    preset: () => ({ name: 'chrome-devtools', command: NPX, args: ['-y', 'chrome-devtools-mcp@latest'] }),
  },
  {
    id: 'gdrive', label: 'Google Drive', brand: 'gdrive', color: '#34a853', category: 'Cloud & Dateien',
    summary: 'Dateien, Docs und Tabellen in Google Drive lesen (erfordert Google Cloud Projekt, Drive API & OAuth 2.0 Client-ID).',
    where: `${NPX} -y @piotr-agier/google-drive-mcp`,
    envKey: 'GOOGLE_DRIVE_OAUTH_CREDENTIALS', envPlaceholder: 'Pfad zur gcp-oauth.keys.json (OAuth Desktop-Client)',
    preset: (secret) => ({ ...GOOGLE_DRIVE_MCP_PRESET, ...(secret ? { secretEnv: { GOOGLE_DRIVE_OAUTH_CREDENTIALS: secret } } : {}) }),
  },
  {
    id: 'gcal', label: 'Google Kalender', brand: 'gcal', color: '#4285f4', category: 'Produktivität',
    summary: 'Termine in Google Kalender lesen & verwalten (erfordert Google Cloud Projekt, Calendar API & OAuth 2.0 Client-ID).',
    where: `${NPX} -y @cocal/google-calendar-mcp`,
    envKey: 'GOOGLE_OAUTH_CREDENTIALS', envPlaceholder: 'Pfad zur gcp-oauth.keys.json (OAuth Desktop-Client)',
    preset: (secret) => ({ name: 'gcal', command: NPX, args: ['-y', '@cocal/google-calendar-mcp'], ...(secret ? { secretEnv: { GOOGLE_OAUTH_CREDENTIALS: secret } } : {}) }),
  },
  {
    id: 'gmail', label: 'Gmail', brand: 'gmail', color: '#ea4335', category: 'Kommunikation',
    summary: 'E-Mails in Gmail lesen, suchen und Entwürfe vorbereiten.',
    where: `${NPX} -y @gongrzhe/server-gmail-autoauth-mcp`,
    preset: () => ({ name: 'gmail', command: NPX, args: ['-y', '@gongrzhe/server-gmail-autoauth-mcp'] }),
  },
  {
    id: 'github', label: 'GitHub', brand: 'github', color: '#e2e8f0', category: 'Entwicklung',
    summary: 'Repositories, Issues, Pull Requests und Code auf GitHub verwalten.',
    where: `${NPX} -y @modelcontextprotocol/server-github`,
    envKey: 'GITHUB_PERSONAL_ACCESS_TOKEN', envPlaceholder: 'ghp_... (GitHub Token)',
    preset: (secret) => ({ name: 'github', command: NPX, args: ['-y', '@modelcontextprotocol/server-github'], ...(secret ? { secretEnv: { GITHUB_PERSONAL_ACCESS_TOKEN: secret } } : {}) }),
  },
  {
    id: 'linear', label: 'Linear', brand: 'linear', color: '#5e6ad2', category: 'Projektplanung',
    summary: 'Aufgaben, Sprints und Issues direkt über Linear MCP steuern.',
    where: 'https://mcp.linear.app/mcp',
    preset: () => ({ name: 'linear', url: 'https://mcp.linear.app/mcp', transport: 'http' }),
  },
  {
    id: 'notion', label: 'Notion', brand: 'notion', color: '#ffffff', category: 'Wissensbasis',
    summary: 'Seiten, Datenbanken und Notizen in Notion lesen & schreiben.',
    where: 'https://mcp.notion.com/mcp',
    preset: () => ({ name: 'notion', url: 'https://mcp.notion.com/mcp', transport: 'http' }),
  },
  {
    id: 'slack', label: 'Slack', brand: 'slack', color: '#e01e5a', category: 'Team-Chat',
    summary: 'Slack-Kanäle lesen und Updates im Team posten.',
    where: `${NPX} -y @modelcontextprotocol/server-slack`,
    envKey: 'SLACK_BOT_TOKEN', envPlaceholder: 'xoxb-... (Slack Bot Token)',
    preset: (secret) => ({ name: 'slack', command: NPX, args: ['-y', '@modelcontextprotocol/server-slack'], ...(secret ? { secretEnv: { SLACK_BOT_TOKEN: secret } } : {}) }),
  },
  {
    id: 'figma', label: 'Figma', brand: 'figma', color: '#a259ff', category: 'Design',
    summary: 'Figma-Frames, Komponenten und Design-Tokens auslesen.',
    where: 'https://mcp.figma.com/mcp',
    preset: () => ({ name: 'figma', url: 'https://mcp.figma.com/mcp', transport: 'http' }),
  },
  {
    id: 'filesystem', label: 'Dateisystem', brand: 'filesystem', color: '#f59e0b', category: 'Lokal',
    summary: 'Kontrollierter MCP-Zugriff auf deinen Desktop- & Arbeitsordner.',
    where: path.join(os.homedir(), 'Desktop'),
    argPlaceholder: 'Ordnerpfad (z. B. Desktop)',
    preset: (folder) => ({ name: 'filesystem', command: NPX, args: ['-y', '@modelcontextprotocol/server-filesystem', folder?.trim() || path.join(os.homedir(), 'Desktop')] }),
  },
  {
    id: 'brave-search', label: 'Brave Search', brand: 'brave', color: '#fb923c', category: 'Web-Suche',
    summary: 'Aktuelle Web- und News-Recherche über Brave Search MCP.',
    where: `${NPX} -y @modelcontextprotocol/server-brave-search`,
    envKey: 'BRAVE_API_KEY', envPlaceholder: 'BSA... (Brave API-Key)',
    preset: (secret) => ({ name: 'brave-search', command: NPX, args: ['-y', '@modelcontextprotocol/server-brave-search'], ...(secret ? { secretEnv: { BRAVE_API_KEY: secret } } : {}) }),
  },
  {
    id: 'ai-memory', label: 'AI Memory (Shared)', brand: 'ai-memory', color: '#34d399', category: 'KI-Brücke',
    summary: 'Teilt Projektgedächtnis, Session-Beobachtungen, Handoffs & Inbox per MCP mit Antigravity und Claude Code.',
    where: 'http://127.0.0.1:49374/mcp',
    preset: () => ({
      name: 'ai-memory',
      command: process.platform === 'win32' ? path.join(LA, 'Programs', 'ai-memory', 'ai-memory.exe') : 'ai-memory',
      args: ['mcp-bridge', '--no-session-id', '--server-url', 'http://127.0.0.1:49374/mcp'],
      timeout: 8000,
    }),
  },
  {
    id: 'project-todos', label: 'Auftrags-Tracker', brand: 'project-todos', color: '#38bdf8', category: 'KI-Brücke',
    summary: 'Teilt die gemeinsame Auftrags- & To-Do-Liste (ANTIGRAVITY_TODO.md) per MCP zwischen Antigravity und Jarvis.',
    where: '~/.gemini/config/plugins/project-todos',
    preset: () => {
      const root = path.join(os.homedir(), '.gemini', 'config', 'plugins', 'project-todos');
      const data = path.join(os.homedir(), '.gemini', 'antigravity', 'plugin_data', 'project-todos');
      return { name: 'project-todos', command: 'node', args: [path.join(root, 'dist', 'server.mjs')], env: { PLUGIN_ROOT: root, PLUGIN_DATA: data } };
    },
  },
  {
    id: 'claude-code', label: 'Claude Code MCP', brand: 'claude', color: '#f97316', category: 'KI-Brücke',
    summary: 'Bindet Claude Code (claude mcp serve) als lokalen MCP-Server ein: Code lesen, bearbeiten & Befehle delegieren.',
    where: 'claude mcp serve',
    preset: () => ({ name: 'claude-code', command: 'claude', args: ['mcp', 'serve'] }),
  },
];

/** Built-in starter skills installable in 1 click inside the Plugins & Skills manager. */
export const SKILL_CATALOG = [
  {
    slug: 'ponytail', name: 'Ponytail', brand: 'skill', color: '#a855f7',
    description: 'Token-Spar-Modus (Standard: Aus): minimale Änderungen, gezieltes Lesen und kleinstes ausreichendes Modell wählen.',
    steps: '# Ponytail Token-Spar-Modus\n1. Waehle die kleinste, sauberste Loesung ohne Over-Engineering oder Code-Duplikate.\n2. Lies nur gezielte Zeilenbereiche statt ganzer Dateien, um Token zu sparen.\n3. Im Standard bleibt dein gewaehltes Hauptmodell aktiv; nur im Multi-Agenten-Betrieb (Coder, Pruefer, Researcher) nutze pro Rolle das kleinste ausreichende Modell.\n4. Antworte kompakt, direkt und auf Deutsch.',
  },
  {
    slug: 'tages-briefing', name: 'Tages-Briefing', brand: 'gemini', color: '#38bdf8',
    description: 'Erstellt morgens eine kompakte Übersicht über offene Aufgaben, Termine und Prioritäten.',
    steps: '# Tages-Briefing\n1. Pruefe offene Zusagen (commitments) und kalendarische Fristen.\n2. Fasse die 3 wichtigsten Prioritaeten fuer heute klar auf Deutsch zusammen.\n3. Weise auf blockierte Aufgaben im Kanban-Board hin.',
  },
  {
    slug: 'code-review-pro', name: 'Code-Review Pro', brand: 'github', color: '#e2e8f0',
    description: 'Prüft geänderte Dateien systematisch auf Logikfehler, Sicherheit, Duplikate und fehlende Tests.',
    steps: '# Code-Review Pro\n1. Lies die geaenderten Module und angrenzenden Aufrufer vollstaendig.\n2. Pruefe Eingabevalidierung, Fehlerpfade, Edge Cases und Modularitaet.\n3. Melde Befunde priorisiert nach Schweregrad mit konkreten Zeilenverweisen.',
  },
  {
    slug: 'deep-research', name: 'Deep-Research', brand: 'brave', color: '#fb923c',
    description: 'Recherchiert Themen tiefgehend im Web und speichert strukturierte Ergebnisse samt Quellen.',
    steps: '# Deep-Research\n1. Zerlege die Forschungsfrage in 3 Teilfragen.\n2. Nutze web_search und web_fetch fuer primaere Quellen.\n3. Erstelle eine strukturierte Zusammenfassung mit klickbaren Quellenlinks.',
  },
  {
    slug: 'drive-ablage', name: 'Drive-Ablage', brand: 'gdrive', color: '#34a853',
    description: 'Sucht, sortiert und fasst Dokumente über den Google-Drive-Konnektor zusammen.',
    steps: '# Google Drive Ablage\n1. Nutze connection_tools auf Server gdrive.\n2. Suche relevante Dokumente nach Betreff oder Datum.\n3. Fasse Kernaussagen als kurze Checkliste zusammen.',
  },
];

export const isSkillDisabled = (config, slug) => Array.isArray(config?.disabledSkills) && config.disabledSkills.includes(slug);

export function setSkillDisabled(config, slug, enabled) {
  const cur = new Set(Array.isArray(config.disabledSkills) ? config.disabledSkills : []);
  if (enabled) cur.delete(slug); else cur.add(slug);
  config.disabledSkills = [...cur];
  return config.disabledSkills;
}

export const activeSkills = (skills, config) => (skills ?? []).filter((k) => !isSkillDisabled(config, k.slug));

/** Pre-install Ponytail as a toggleable optional skill (disabled by default until enabled in the menu). */
export async function ensureOptionalPonytailSkill({ readSkill, saveSkill, config, saveConfig }) {
  if (!config || config.ponytailSeeded) return false;
  config.ponytailSeeded = true;
  if (!readSkill('ponytail')) {
    const p = SKILL_CATALOG.find((s) => s.slug === 'ponytail');
    if (p) await saveSkill({ name: p.name, description: p.description, steps: p.steps }).catch(() => {});
  }
  setSkillDisabled(config, 'ponytail', false);
  saveConfig?.();
  return true;
}

const WALLPAPER_LABELS = { gcal: 'Kalender', gdrive: 'Google Drive', 'chrome-devtools': 'Chrome' };

/** Compact live connector badges for Desktop Live-HUD & orbital radar ring. */
export function buildWallpaperConnectors({ mcpConnections = [], localServers = [], signedInProviders = [], activeProvider = '', activeTargets = null, activeSkillsList = [], hasChrome = true, hasFiles = true, filesStatus = 'gray', chromeStatus = 'gray' } = {}) {
  const seen = new Set(), items = [];
  const activeSet = activeTargets ? new Set([...activeTargets].map((x) => String(x).toLowerCase())) : null;
  const push = (id, label, kind, status, enabled = true, keys = []) => {
    const k = String(id).toLowerCase();
    if (seen.has(k)) return;
    seen.add(k);
    const active = activeSet ? [k, `${kind}:${k}`, ...keys.map((x) => String(x).toLowerCase())].some((x) => activeSet.has(x)) : false;
    items.push({ id: String(id), label, kind, status, active, enabled });
  };
  let mcpChromeState = null;
  for (const m of mcpConnections) {
    const st = !m.enabled ? 'gray' : m.state === 'connected' ? 'green' : m.state === 'error' ? 'red' : 'yellow';
    const rawName = String(m.name || '');
    if (rawName.toLowerCase() === 'chrome-devtools') { mcpChromeState = st; continue; }
    push(rawName, WALLPAPER_LABELS[rawName.toLowerCase()] || rawName, 'mcp', st, !!m.enabled, [`mcp:${rawName}`, rawName.toLowerCase()]);
  }
  const effectiveChromeStatus = mcpChromeState || chromeStatus;
  if (hasChrome) {
    push('chrome', 'Chrome', 'browser', effectiveChromeStatus, true, ['browser', 'web', 'chrome-devtools', 'mcp:chrome-devtools']);
    if (effectiveChromeStatus === 'green') {
      push('gkeep', 'Google Notiz', 'browser', 'green', true, ['chrome', 'chrome-devtools', 'mcp:chrome-devtools', 'keep', 'notiz']);
      push('notebooklm', 'NotebookLM', 'browser', 'green', true, ['chrome', 'chrome-devtools', 'mcp:chrome-devtools', 'nlm']);
    }
  }
  if (hasFiles) push('filesystem', 'Apps & PC', 'files', filesStatus, true, ['files', 'apps', 'pc']);
  const hasOllama = localServers.some((s) => s.on || s.id === 'ollama');
  if (hasOllama || activeProvider === 'local') {
    const on = localServers.some((s) => s.on);
    push('ollama', 'Ollama', 'local', on ? 'green' : 'gray', on, ['local']);
  }
  for (const p of ['gemini', 'claude', 'codex']) {
    if (signedInProviders.includes(p) || activeProvider === p) {
      const lbl = p === 'gemini' ? 'Gemini' : p === 'claude' ? 'Claude' : 'Codex';
      push(p, lbl, 'agent', signedInProviders.includes(p) ? 'green' : 'yellow', true);
    }
  }
  for (const s of activeSkillsList) push(`skill:${s.slug}`, s.name || s.slug, 'skill', 'gray', true, ['skill', s.slug]);
  return items.slice(0, 10);
}

/** Add a preset or custom MCP server via mcp.probe + mcp.add + safety checks. */
export async function addConnectorFromCatalog({ mcp, presetId, secret, name, url, command, args = [], allowActions = () => true, openUrl = () => {} }) {
  const entry = CONNECTOR_CATALOG.find((c) => c.id === presetId);
  const spec = entry ? entry.preset(secret) : { name: String(name || '').trim(), ...(url ? { url: String(url).trim(), transport: 'http' } : { command: String(command || '').trim(), args: Array.isArray(args) ? args : [] }) };
  if (!spec.name) throw new Error('Bitte einen Konnektor-Namen angeben.');
  const verdict = checkMcpServer(spec);
  if (verdict.level === BLOCK) throw new Error(`Sicherheitsblock: ${verdict.reason}`);
  if (spec.command && !allowActions()) throw new Error('Lokale MCP-Server benötigen "Dateibearbeitungen & Befehle erlauben". Bitte zuerst aktivieren.');
  if (mcp.has(spec.name)) return mcp.setEnabled(spec.name, true);
  if (typeof mcp.probe === 'function') {
    const p = await mcp.probe({ ...spec, ...(spec.secretEnv ? { env: spec.secretEnv } : {}), ...(spec.secretHeaders ? { headers: spec.secretHeaders } : {}) });
    if (!p?.ok && !p?.requiresAuth) throw new Error(`${spec.name} konnte nicht gestartet werden: ${p?.error ?? 'keine Antwort'}`);
  }
  const res = await mcp.add(spec);
  if (res?.requiresAuth) return mcp.login(spec.name, openUrl).catch((e) => { throw new Error(`${spec.name} gespeichert, Anmeldung noch offen: ${e?.message ?? e}`); });
  if (res && res.ok === false) throw new Error(`${spec.name} konnte nicht verbunden werden: ${res.error ?? 'unbekannter Fehler'}`);
  return res;
}

/** Install either a built-in starter skill preset or fetch/install from GitHub / skills.sh URL. */
export async function installSkillEntry({ slug, source, saveSkill, fetchSkills, installSkill }) {
  if (slug) {
    const preset = SKILL_CATALOG.find((s) => s.slug === slug);
    if (!preset) throw new Error(`Unbekannter Starter-Skill: ${slug}`);
    return saveSkill({ name: preset.name, description: preset.description, steps: preset.steps });
  }
  const src = String(source || '').trim();
  if (!src) throw new Error('Bitte Skill-Link (GitHub / skills.sh / owner/repo) angeben.');
  const fetched = await fetchSkills(src);
  if (fetched?.choices?.length && !fetched?.skills?.length) {
    const all = await fetchSkills(src, { pick: 'all' });
    const installed = [];
    for (const sk of (all.skills || []).slice(0, 5)) installed.push(await installSkill(sk));
    return installed[0] || { slug: fetched.choices[0], count: installed.length };
  }
  if (!fetched?.skills?.length) throw new Error('Kein gültiger SKILL.md unter diesem Link gefunden.');
  return installSkill(fetched.skills[0]);
}

/** Build 3D & Sidebar payload for the Plugins & Skills management view (`view=plugins`). */
export function buildPluginsGraph({ skills = [], disabledSlugs = [], mcpConnections = [], localServers = [], liveGadgets = [] } = {}) {
  const dis = new Set(disabledSlugs);
  const nodes = [
    { id: 'hub', group: 'hub', brand: 'hub', brandColor: '#78ffe2', label: 'Plugins & Skills Hub', status: 'green', detail: `${mcpConnections.length} Konnektoren · ${skills.length} Skills · ${liveGadgets.length} Live-Gadgets`, ring: 0 },
    ...mcpConnections.map((m) => ({
      id: `mcp-${m.name}`, group: 'mcp', brand: m.name, label: m.name,
      status: !m.enabled ? 'gray' : m.state === 'connected' ? 'green' : m.state === 'error' ? 'red' : 'yellow',
      detail: `Konnektor · ${m.state || 'bereit'} (${m.toolCount || 0} Tools)`,
      ring: 1, toggleable: true, toggleKind: 'mcp', targetId: m.name, enabled: !!m.enabled, state: m.state, removable: true,
    })),
    ...localServers.filter((s) => s.on || s.custom).map((s) => ({
      id: `srv-${s.id || s.label}`, group: 'local', brand: 'ollama', label: s.label || s.id,
      status: s.on ? 'green' : 'gray', detail: `Lokales KI-Plugin · ${s.baseUrl || '127.0.0.1'}`, ring: 1,
    })),
    ...liveGadgets.map((g) => ({
      id: `gadget-${g.id}`, group: 'gadget', brand: g.brand || 'bayern', brandColor: g.color || '#ef4444', label: g.name,
      status: g.enabled ? 'green' : 'gray',
      detail: `${g.enabled ? 'Aktiv' : 'Aus'} · Live-Gadget · ${g.description}`,
      ring: 1, toggleable: true, toggleKind: 'gadget', targetId: g.id, enabled: !!g.enabled,
    })),
    ...skills.map((k) => {
      const enabled = !dis.has(k.slug);
      return {
        id: `skill-${k.slug}`, group: 'skill', brand: k.slug, label: k.name || k.slug,
        status: enabled ? 'green' : 'gray',
        detail: `${enabled ? 'Aktiv' : 'Deaktiviert'} · ${k.description || 'Skill'}`,
        ring: 2, toggleable: true, toggleKind: 'skill', targetId: k.slug, enabled, readonly: !!k.readonly, removable: !k.readonly,
      };
    }),
  ];
  const links = nodes.slice(1).map((n) => ({ from: 'hub', to: n.id, color: n.status === 'green' ? 'emerald' : n.status === 'red' ? 'red' : 'slate' }));
  return {
    view: 'plugins',
    title: 'Plugins & Skills Verwalter (3D)',
    subtitle: `${skills.length} Skills · ${liveGadgets.length} Live-Gadgets · ${mcpConnections.length} Konnektoren`,
    nodes,
    links,
    connectorCatalog: CONNECTOR_CATALOG,
    skillCatalog: SKILL_CATALOG,
  };
}

export const STABLE_GEMINI_MODELS = [
  { id: 'gemini-2.5-flash', name: 'Gemini 2.5 Flash', provider: 'gemini', contextWindow: 1048576, maxOutputTokens: 65536, supportsThinking: true, supportsImages: true, supportsVideo: true, maxVideoBytes: 20971520, costTier: 'low', maxThinkingLevel: 'high', authStorageKeys: ['gemini-api'] },
  { id: 'gemini-2.5-flash-lite', name: 'Gemini 2.5 Flash Lite', provider: 'gemini', contextWindow: 1048576, maxOutputTokens: 65536, supportsThinking: true, supportsImages: true, supportsVideo: true, maxVideoBytes: 20971520, costTier: 'low', maxThinkingLevel: 'high', authStorageKeys: ['gemini-api'] },
];

/** Ensure stable Google AI Studio models (2.5 Flash / Lite) are registered so free-tier keys work reliably. */
export function registerStableGeminiModels({ getModel, registerRuntimeModels }) {
  const missing = STABLE_GEMINI_MODELS.filter((m) => !getModel(m.id));
  if (missing.length) registerRuntimeModels(missing);
}
