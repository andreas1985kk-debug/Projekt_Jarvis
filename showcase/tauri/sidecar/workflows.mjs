// 1-Click workflow & skill presets (+ Neues Projekt, Recherchieren, App bauen, Webseite, Planen, Projekt-Graph).
import { execFile } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { promisify } from 'node:util';
import { buildRepoMapIndex } from './repo-map.mjs';
import { BLOCK, checkWrite } from './safety.mjs';

const execFileAsync = promisify(execFile);

/** Catalog of 1-click workflow presets surfaced in Panel, Command Center, and Desktop Live-Wallpaper. */
export const WORKFLOW_PRESETS = [
  { id: 'new_project', label: '+ New project', icon: '+', kind: 'scaffold', askPlaceholder: 'Projektname oder Idee (z. B. Kunden-Portal)…', chatPrefix: 'Neues Projekt anlegen: ' },
  { id: 'research', label: 'Research', icon: 'R', kind: 'prompt', askPlaceholder: 'Was soll ich recherchieren?', chatPrefix: 'Recherchiere strukturiert mit Quellen auf Deutsch: ' },
  { id: 'app', label: 'Build app', icon: 'A', kind: 'prompt', askPlaceholder: 'Welche App soll gebaut werden?', chatPrefix: 'App entwickeln (saubere Architektur, Tests, Build-Check): ' },
  { id: 'web', label: 'Website', icon: 'W', kind: 'prompt', askPlaceholder: 'Welche Webseite oder UI soll entstehen?', chatPrefix: 'Webseite erstellen (Responsive UI, A11y, Live-Test): ' },
  { id: 'plan', label: 'Plan', icon: 'P', kind: 'prompt', askPlaceholder: 'Was soll vorab geplant werden?', chatPrefix: 'Erst sauber planen (Spezifikation -> Plan -> Tasks, erst dann bauen): ' },
  { id: 'project_graph', label: 'Project graph', icon: 'G', kind: 'graph', askPlaceholder: '', chatPrefix: '' },
];

const BY_ID = new Map(WORKFLOW_PRESETS.map((p) => [p.id, p]));

/** Return a preset definition by id, or null when unknown. */
export const getWorkflowPreset = (id) => BY_ID.get(String(id || '')) ?? null;

/** Sanitize a free-form project title into a safe folder slug without path traversal. */
export function slugifyProjectName(name) {
  const clean = String(name ?? '').trim().toLowerCase()
    .replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss')
    .replace(/[^a-z0-9_-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 48);
  return clean || `projekt-${new Date().toISOString().slice(0, 10)}`;
}

/** Create a structured new project directory inside `baseDir`, validating every file through `safety.mjs`. */
export async function scaffoldProjectDir({ name, baseDir, homeDir, gitInit = false } = {}) {
  if (!baseDir || !homeDir) throw new Error('baseDir and homeDir are required.');
  const slug = slugifyProjectName(name);
  let targetDir = path.resolve(baseDir, slug);
  if (fs.existsSync(targetDir)) targetDir = path.resolve(baseDir, `${slug}-${Date.now().toString(36).slice(-4)}`);
  const files = [
    ['README.md', `# ${String(name || slug).trim()}\n\nErstellt mit Projekt Jarvis KI-Hub v0.8 Gemini.\n\n## Struktur\n- \`src/\` — Quellcode\n- \`docs/\` — Konzepte & Spezifikationen\n- \`tests/\` — Automatisierte Tests\n`],
    ['AGENTS.md', `# AGENTS.md\n\n- Standard-Ausgabesprache: Deutsch.\n- Architektur vor Implementierung abstimmen.\n- Jede relevante Änderung mit Tests verifizieren.\n`],
    ['.gitignore', `node_modules/\ndist/\ntarget/\n.env\n*.log\n`],
  ];
  for (const [rel, content] of files) {
    const dest = path.join(targetDir, rel);
    const verdict = checkWrite(dest, homeDir, { byAgent: false, content });
    if (verdict.level === BLOCK) throw new Error(`Safety block: ${verdict.reason}`);
  }
  for (const sub of ['src', 'docs', 'tests']) fs.mkdirSync(path.join(targetDir, sub), { recursive: true });
  for (const [rel, content] of files) fs.writeFileSync(path.join(targetDir, rel), content, 'utf8');
  let git = false;
  if (gitInit) {
    try { await execFileAsync('git', ['init'], { cwd: targetDir, timeout: 8000, windowsHide: true }); git = true; } catch { git = false; }
  }
  return { slug: path.basename(targetDir), dir: targetDir, git, files: files.map(([f]) => f) };
}

/** Build deterministic Knowledge & Project Architecture Graph nodes from `RepoMapIndex` (zero LLM tokens). */
export function buildProjectGraph(rootDir, { maxNodes = 14 } = {}) {
  const index = buildRepoMapIndex(rootDir);
  const groups = new Map();
  for (const f of index.files) {
    const parts = f.file.split('/');
    const key = parts.length <= 1 ? 'root' : parts.slice(0, Math.min(2, parts.length - 1)).join('/');
    const g = groups.get(key) ?? { key, files: 0, lines: 0, exports: 0, sample: f.file };
    g.files += 1;
    g.lines += f.lines;
    g.exports += f.exports.length;
    groups.set(key, g);
  }
  const ranked = [...groups.values()].sort((a, b) => b.files - a.files || b.lines - a.lines).slice(0, maxNodes);
  const nodes = [
    { id: 'kanban', label: 'Projekt-Kern', kind: 'board', health: 'green', enabled: true, statusMessage: `${index.fileCount} Dateien · ${ranked.length} Module` },
    ...ranked.map((g, i) => ({
      id: `mod-${g.key.replace(/[^a-z0-9]+/gi, '-').toLowerCase()}`,
      label: `${g.key} (${g.files})`,
      kind: i < 4 ? 'agent' : 'mcp',
      health: 'green',
      enabled: true,
      statusMessage: `${g.files} Dateien · ${g.lines} Zeilen · ${g.exports} Exporte · z. B. ${g.sample}`,
      quickActions: [{ id: 'project_graph', label: 'Graph neu scannen' }],
    })),
  ];
  return { nodes, fileCount: index.fileCount, moduleCount: ranked.length, generatedAt: index.generatedAt };
}

/** Build the structured chat instruction injected when a 1-click workflow launches. */
export function workflowPromptFor(id, { projectPath = '', topic = '' } = {}) {
  const goal = String(topic || '').trim();
  if (id === 'new_project') {
    return `Ich habe das neue Projekt unter "${projectPath}" angelegt (Ordner: src/, docs/, tests/, AGENTS.md, README.md).${goal ? ` Thema: ${goal}.` : ''} Lass uns direkt Architektur und die nächsten Schritte planen (auf Deutsch).`;
  }
  if (id === 'research') return `Starte eine strukturierte Web- und Wissens-Recherche${goal ? ` zu: ${goal}` : ''}. Fasse Ergebnisse mit Quellen und konkreter Empfehlung auf Deutsch zusammen.`;
  if (id === 'app') return `Workflow "App bauen" aktiv${goal ? ` für: ${goal}` : ''}. Nutze saubere Modularität (kleine Dateien, klare Schnittstellen), schreibe passende Tests und prüfe am Ende Build & Tests (Antwort auf Deutsch).`;
  if (id === 'web') return `Workflow "Webseite erstellen" aktiv${goal ? ` für: ${goal}` : ''}. Plane klares Responsive Layout (Desktop & Mobile), saubere Kontraste/A11y und prüfe das gerenderte Ergebnis (Antwort auf Deutsch).`;
  if (id === 'plan') return `Workflow "Strukturierte Planung" aktiv${goal ? ` für: ${goal}` : ''}. Arbeite in drei Schritten (Spezifikation -> Architektur-Plan -> Aufgabenliste) und frage Unklarheiten gezielt ab, bevor Code geschrieben wird.`;
  return goal;
}

const TRAY_I18N = {
  de: {
    working: (n) => `${n} arbeitet…`, signingIn: (p) => `Anmelden bei ${p}…`, notSignedIn: 'Nicht angemeldet',
    panel: 'Panel öffnen…', commandCenter: 'Command Center öffnen…', show: (n) => `${n} zeigen`, ask: (n) => `${n} fragen…`,
    snap: 'Bereich markieren & fragen…', wallpaper: 'Desktop Live-Hintergrund',
    vizMenu: '3D-Ansichten (Three.js)', vizConnectors: 'Konnektoren (3D)…', vizBrain: 'Gehirn-Architektur (3D)…', vizData: 'Datenzugriffe (3D)…',
    newProj: '+ Neues Projekt…', projGraph: 'Projekt-Graph anzeigen', stop: 'Stopp', diagnostics: 'Diagnose speichern…',
    resume: (s) => `Letzten Auftrag fortsetzen · ${s}`, resumeRunning: (s) => `Auftrag läuft · ${s}`,
    getVer: (v) => `Jarvis ${v} herunterladen…`, installing: (v) => `Installiere ${v}…`, installUpdate: (v) => `Update ${v} installieren & neu starten`, quit: 'Jarvis beenden',
  },
  en: {
    working: (n) => `${n} is working…`, signingIn: (p) => `Signing in to ${p}…`, notSignedIn: 'Not signed in',
    panel: 'Open Panel…', commandCenter: 'Open Command Center…', show: (n) => `Show ${n}`, ask: (n) => `Ask ${n}…`,
    snap: 'Ask About an Area…', wallpaper: 'Desktop Live-Wallpaper',
    vizMenu: '3D Views (Three.js)', vizConnectors: 'Connectors (3D)…', vizBrain: 'Brain Architecture (3D)…', vizData: 'Data Access (3D)…',
    newProj: '+ New project…', projGraph: 'Show Project graph', stop: 'Stop', diagnostics: 'Save Diagnostics…',
    resume: (s) => `Resume Last Job · ${s}`, resumeRunning: (s) => `Job Running · ${s}`,
    getVer: (v) => `Get Jarvis ${v}…`, installing: (v) => `Installing ${v}…`, installUpdate: (v) => `Install Update ${v} and Restart`, quit: 'Quit Jarvis',
  },
  ru: {
    working: (n) => `${n} работает…`, signingIn: (p) => `Вход в ${p}…`, notSignedIn: 'Вход не выполнен',
    panel: 'Открыть панель…', commandCenter: 'Открыть Command Center…', show: (n) => `Показать ${n}`, ask: (n) => `Спросить ${n}…`,
    snap: 'Спросить об области…', wallpaper: 'Живые обои рабочего стола',
    vizMenu: '3D-виды (Three.js)', vizBrain: 'Мозг (3D)…', vizConnectors: 'Коннекторы (3D)…', vizData: 'Доступ к данным (3D)…',
    newProj: '+ Новый проект…', projGraph: 'Показать граф проекта', stop: 'Стоп', diagnostics: 'Сохранить диагностику…',
    resume: (s) => `Продолжить последнюю задачу · ${s}`, resumeRunning: (s) => `Задача выполняется · ${s}`,
    getVer: (v) => `Скачать Jarvis ${v}…`, installing: (v) => `Установка ${v}…`, installUpdate: (v) => `Установить обновление ${v} и перезапустить`, quit: 'Выйти из Jarvis',
  },
};

/** Build localized system tray menu items (`de` default, `en`, `ru`) for the native shell. */
export function buildTrayMenu({
  lang = 'de', name = 'JARVIS', busy = false, loggingInLabel = '', modelLabel = '',
  hotkeys = false, summonAccel = null, snapOk = false, snapAccel = null,
  win = false, liveWallpaper = true, diagnosing = false, update = null,
  resume = null, // the last long job still open: { label: 'Bilder 87/212', running, mine }
} = {}) {
  const L = TRAY_I18N[lang] ?? TRAY_I18N.de;
  const status = busy ? L.working(name) : loggingInLabel ? L.signingIn(loggingInLabel) : modelLabel || L.notSignedIn;
  const updLabel = update?.available ? (update.page ? L.getVer(update.available) : update.installing ? L.installing(update.available) : L.installUpdate(update.available)) : null;
  return [
    { id: 'status', label: status, enabled: false },
    ...(resume ? [{ id: 'resume_job', label: resume.running ? L.resumeRunning(resume.label) : L.resume(resume.label), enabled: !resume.running }] : []),
    { sep: true },
    { id: 'panel', label: L.panel },
    { id: 'command_center', label: L.commandCenter },
    {
      id: 'sub:viz3d',
      label: L.vizMenu,
      items: [
        { id: 'wf:viz_connectors', label: L.vizConnectors },
        { id: 'wf:viz_brain', label: L.vizBrain },
        { id: 'wf:viz_data', label: L.vizData },
      ],
    },
    { id: 'show', label: L.show(name), ...(hotkeys && summonAccel ? { accel: summonAccel } : {}) },
    { id: 'ask', label: L.ask(name), enabled: !busy },
    ...(snapOk ? [{ id: 'snap', label: L.snap, ...(snapAccel ? { accel: snapAccel } : {}) }] : []),
    ...(win ? [{ id: 'livewallpaper', label: L.wallpaper, checked: liveWallpaper !== false }] : []),
    { id: 'wf:new_project', label: L.newProj },
    { id: 'wf:project_graph', label: L.projGraph },
    { id: 'stop', label: L.stop, enabled: busy || !!resume?.mine },
    { id: 'diagnostics', label: L.diagnostics, enabled: !diagnosing },
    ...(updLabel ? [{ sep: true }, { id: 'install_update', label: updLabel, enabled: !update.installing }] : []),
    { sep: true },
    { id: 'quit', label: L.quit },
  ];
}
