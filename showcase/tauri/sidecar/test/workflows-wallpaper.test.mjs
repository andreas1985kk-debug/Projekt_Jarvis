// Tests for 1-click workflow presets, safe project scaffolding, Project-Graph generation, and Live-Wallpaper icon avoidance.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { WORKFLOW_PRESETS, buildProjectGraph, buildTrayMenu, getWorkflowPreset, scaffoldProjectDir, slugifyProjectName, workflowPromptFor } from '../workflows.mjs';
import { brainDocs, buildBrainGraph, buildConnectorsGraph, buildDataAccessGraph } from '../viz-graphs.mjs';

const require = createRequire(import.meta.url);
const { placeHudInFreeZone } = require('../../../jarvis/wallpaper-layout.js');

// 1. All 6 workflow presets exist & lookup works cleanly
assert.deepEqual(WORKFLOW_PRESETS.map((p) => p.id), ['new_project', 'research', 'app', 'web', 'plan', 'project_graph']);
assert.equal(getWorkflowPreset('project_graph')?.label, 'Project graph');
assert.equal(getWorkflowPreset('unknown'), null);
assert.equal(slugifyProjectName('Büro-App v2 / Test!'), 'buero-app-v2-test');

// 2. Safe project scaffolding inside homeDir, blocked outside homeDir via safety.mjs
const tmpHome = fs.mkdtempSync(path.join(os.tmpdir(), 'jarvis-wf-home-'));
const projRoot = path.join(tmpHome, 'projects');
try {
  const created = await scaffoldProjectDir({ name: 'Mein Kunden-Hub', baseDir: projRoot, homeDir: tmpHome, gitInit: false });
  assert.equal(created.slug, 'mein-kunden-hub');
  for (const sub of ['src', 'docs', 'tests']) assert.ok(fs.existsSync(path.join(created.dir, sub)), `${sub}/ exists`);
  for (const f of ['README.md', 'AGENTS.md', '.gitignore']) assert.ok(fs.existsSync(path.join(created.dir, f)), `${f} exists`);
  await assert.rejects(() => scaffoldProjectDir({ name: 'escape', baseDir: path.join(path.parse(tmpHome).root, 'jarvis-wf-outside'), homeDir: path.join(tmpHome, 'isolated-only'), gitInit: false }), /Safety block/);

  // 3. Project Graph over the new directory via repo-map.mjs (zero LLM tokens)
  fs.writeFileSync(path.join(created.dir, 'src', 'index.js'), 'export function main() { return 42; }\n', 'utf8');
  const graph = buildProjectGraph(created.dir);
  assert.ok(graph.fileCount >= 1);
  assert.ok(graph.nodes.some((n) => n.id === 'kanban'));
  assert.ok(graph.nodes.some((n) => /src/.test(n.label)));

  // 4. Structured German workflow prompts
  assert.match(workflowPromptFor('new_project', { projectPath: created.dir, topic: 'Portal' }), /Deutsch/);
  assert.match(workflowPromptFor('research', { topic: 'KI Trends' }), /KI Trends/);
  assert.match(workflowPromptFor('plan', { topic: 'CRM' }), /Spezifikation -> Architektur-Plan -> Aufgabenliste/);
} finally {
  fs.rmSync(tmpHome, { recursive: true, force: true });
}

// 5. Desktop-Icon-Avoidance layout solver: zero collisions across desktop icon layouts
const work = { x: 0, y: 0, w: 1920, h: 1032 };
const hud = { w: 410, h: 260 };
{
  const leftIcons = [[20, 20, 90, 100], [20, 140, 90, 100], [20, 260, 90, 100], [20, 380, 90, 100]];
  const p = placeHudInFreeZone(leftIcons, work, hud);
  assert.equal(p.hits, 0, 'avoids left desktop icons cleanly');
}
{
  // Occupy bottom-right & right-top so solver shifts HUD to bottom-left cleanly
  const rightIcons = [[1480, 740, 420, 280], [1480, 20, 420, 280], [1480, 360, 420, 280]];
  const p = placeHudInFreeZone(rightIcons, work, hud);
  assert.equal(p.hits, 0, 'avoids right desktop column cleanly');
  assert.ok(p.x < 960, `moves left when right side is busy (x=${p.x})`);
}
{
  // Scattered desktop icons
  const scatter = [[30, 30, 100, 100], [1760, 40, 100, 100], [1760, 880, 100, 100], [30, 880, 100, 100]];
  const p = placeHudInFreeZone(scatter, work, hud);
  assert.equal(p.hits, 0, 'finds clear center/edge pocket around 4 occupied corners');
}

// 6. Wire sanity checks for live-wallpaper.html (Custom Dropdown + 3D viz buttons), viz-3d.html, and wallpaper.rs
const readRel = (p) => fs.readFileSync(fileURLToPath(new URL(p, import.meta.url)), 'utf8');
const wpHtml = readRel('../../../jarvis/live-wallpaper.html');
for (const wfId of ['new_project', 'research', 'app', 'web', 'plan', 'project_graph', 'viz_connectors', 'viz_brain', 'command_center']) {
  assert.ok(wpHtml.includes(`data-wf="${wfId}"`), `live-wallpaper has workflow/viz action ${wfId}`);
}
const panelJs = readRel('../../../panel/panel.js');
assert.ok(panelJs.includes("id: 'command_center'"), 'panel Home exposes Kanban Board (command_center) button');
const ccHtml = readRel('../../../jarvis/command-center.html');
assert.ok(ccHtml.includes('data-wf="project_graph"') && ccHtml.includes('data-wf="viz_connectors"'), 'command-center exposes dropdown & 3D views');
assert.ok(ccHtml.includes('data-wf="graph_world"') && ccHtml.includes("get('view') === 'graph'"), 'the graph world opens as its own window (command-center.html?view=graph)');
const wpRs = readRel('../../src-tauri/src/wallpaper.rs');
assert.match(wpRs, /SHELLDLL_DefView/, 'wallpaper.rs inspects SHELLDLL_DefView for Win+D WorkerW/Progman layering');
assert.match(wpRs, /WS_EX_TRANSPARENT/, 'wallpaper.rs marks live wallpaper click-through via WS_EX_TRANSPARENT');
assert.match(wpRs, /set_ignore_cursor_events\(true\)/, 'wallpaper.rs enables ignore_cursor_events on live_wallpaper');
assert.match(wpRs, /HWND_BOTTOM/, 'wallpaper.rs uses HWND_BOTTOM instead of HWND_TOP (0)');

// 7. Localized tray menu defaults to German (including 3D-Ansichten submenu) & switches to EN/RU
{
  const de = buildTrayMenu({ lang: 'de', name: 'JARVIS', snapOk: true, win: true, liveWallpaper: true });
  assert.ok(de.some((i) => i.id === 'panel' && i.label === 'Panel öffnen…'));
  assert.ok(de.some((i) => i.id === 'command_center' && i.label === 'Command Center öffnen…'));
  const sub = de.find((i) => i.id === 'sub:viz3d');
  assert.ok(sub && ['wf:viz_connectors', 'wf:viz_brain', 'wf:viz_data'].every((id) => sub.items.some((i) => i.id === id)), 'tray has 3D submenu');
  assert.ok(de.some((i) => i.id === 'livewallpaper' && i.label === 'Desktop Live-Hintergrund' && i.checked === true));
  assert.ok(de.some((i) => i.id === 'quit' && i.label === 'Jarvis beenden'));
  const ru = buildTrayMenu({ lang: 'ru', name: 'JARVIS', busy: true });
  assert.ok(ru.some((i) => i.id === 'quit' && i.label === 'Выйти из Jarvis'));
  const en = buildTrayMenu({ lang: 'en', name: 'JARVIS' });
  assert.ok(en.some((i) => i.id === 'quit' && i.label === 'Quit Jarvis'));
  // The last long job: a resume item while it's open, greyed out (no second run) while it runs.
  assert.ok(!de.some((i) => i.id === 'resume_job'), 'no item without an open job');
  const open = buildTrayMenu({ resume: { label: 'Bilder 87/212', running: false } }).find((i) => i.id === 'resume_job');
  assert.deepEqual([open.label, open.enabled], ['Letzten Auftrag fortsetzen · Bilder 87/212', true]);
  const running = buildTrayMenu({ resume: { label: 'Bilder 88/212', running: true, mine: true } });
  assert.equal(running.find((i) => i.id === 'resume_job').enabled, false);
  assert.equal(running.find((i) => i.id === 'stop').enabled, true, 'Stop ends a resumed run');
}

// 8. Three.js 3D graph builders (Connectors, Brain, Data Access) & offline bundle check
{
  const cg = buildConnectorsGraph({ agents: [{ id: 'claude', label: 'Claude', health: 'green' }], mcpConnections: [{ name: 'linear', enabled: true, state: 'connected' }] });
  assert.equal(cg.view, 'connectors');
  assert.ok(cg.nodes.some((n) => n.id === 'mcp-linear' && n.status === 'green'));
  const bg = buildBrainGraph({ lookName: 'JARVIS', factsCount: 5, commitmentsCount: 2, skillsCount: 3 });
  { // The brain shows the second brain's folders and their newest documents (names only).
    const fsm = await import('node:fs'), osm = await import('node:os'), pm = await import('node:path');
    const root = fsm.mkdtempSync(pm.join(osm.tmpdir(), 'sb-')), ctx = pm.join(root, 'context');
    fsm.mkdirSync(pm.join(ctx, 'sub'), { recursive: true });
    for (const n of ['a.md', 'b.md', '.hidden']) fsm.writeFileSync(pm.join(ctx, n), 'x');
    const docs = brainDocs([{ key: 'context', label: 'context', path: ctx, dir: true }, { key: 'gone', path: pm.join(root, 'nope'), dir: true }]);
    assert.equal(docs.length, 1); assert.equal(docs[0].count, 2); assert.equal(docs[0].folders, 1);
    assert.deepEqual([...docs[0].docs].sort(), ['a.md', 'b.md']);
    const g = buildBrainGraph({ brainName: 'Brain', docs });
    assert.ok(g.nodes.some((n) => n.id === 'sb' && n.status === 'green') && g.nodes.some((n) => n.label === 'a.md' && n.ring === 3), 'brain lists second brain folders and documents');
    assert.ok(buildBrainGraph({}).nodes.some((n) => n.id === 'sb' && n.status === 'gray'), 'no second brain: one gray node');
    fsm.rmSync(root, { recursive: true, force: true });
  }
  assert.equal(bg.view, 'brain');
  assert.ok(bg.nodes.length >= 8 && bg.links.length >= 6);
  const dg = buildDataAccessGraph({ allowActions: false, mcpConnections: [{ name: 'gdrive', enabled: true, state: 'connected' }] });
  assert.equal(dg.view, 'data');
  assert.ok(dg.nodes.some((n) => n.id === 'sb_raw'));
  const vizHtml = readRel('../../../jarvis/viz-3d.html');
  assert.ok(vizHtml.includes('three.bundle.js') && vizHtml.includes('UnrealBloomPass'), 'viz-3d uses local Three.js + UnrealBloomPass bundle');
  assert.ok(fs.existsSync(fileURLToPath(new URL('../../../jarvis/three.bundle.js', import.meta.url))), 'three.bundle.js exists');
}

// 9. Colored brand icons, HUD gear & connector strip, and Plugins & Skills manager catalog
{
  const { CONNECTOR_CATALOG, SKILL_CATALOG, activeSkills, addConnectorFromCatalog, buildPluginsGraph, buildWallpaperConnectors, ensureOptionalPonytailSkill, setSkillDisabled } = await import('../connectors-catalog.mjs');
  const { checkSkill } = await import('../safety.mjs');
  const { slugOf } = await import('../skills.mjs');
  assert.ok(CONNECTOR_CATALOG.some((c) => c.id === 'gdrive' && c.color === '#34a853'), 'catalog includes colored Google Drive preset');
  assert.ok(CONNECTOR_CATALOG.some((c) => c.id === 'chrome-devtools' && c.where.includes('chrome-devtools-mcp')), 'catalog includes real Chrome DevTools preset without broken @chrome-devtools scope');
  assert.ok(CONNECTOR_CATALOG.some((c) => c.id === 'gcal' && c.where.includes('@cocal/google-calendar-mcp')), 'catalog includes Google Calendar preset');
  assert.ok(CONNECTOR_CATALOG.every((c) => !String(c.where || '').includes('npx.cmd')), 'catalog never hardcodes npx.cmd');
  assert.ok(SKILL_CATALOG.length >= 4 && SKILL_CATALOG[0].slug === 'ponytail', 'starter skill presets include optional Ponytail');
  for (const sk of SKILL_CATALOG) assert.equal(slugOf(sk.name), sk.slug, `skill catalog slug matches slugOf(${sk.name})`);
  const pt = SKILL_CATALOG[0];
  assert.notEqual(checkSkill(`${pt.name}\n${pt.description}\n${pt.steps}`).level, 'block', 'Ponytail skill text passes safety check');

  const ptCfg = {};
  let savedPt = null;
  await ensureOptionalPonytailSkill({
    readSkill: () => null,
    saveSkill: async (s) => { savedPt = s; },
    config: ptCfg,
    saveConfig: () => {},
  });
  assert.ok(savedPt && ptCfg.ponytailSeeded === true, 'Ponytail seeded once cleanly');
  assert.ok(ptCfg.disabledSkills.includes('ponytail'), 'Ponytail starts disabled by default');

  const cfg = {};
  const skills = [{ slug: 'alpha', name: 'Alpha' }, { slug: 'beta', name: 'Beta' }];
  setSkillDisabled(cfg, 'beta', false);
  assert.deepEqual(activeSkills(skills, cfg).map((s) => s.slug), ['alpha'], 'disabled skill filtered from active LLM index');
  setSkillDisabled(cfg, 'beta', true);
  assert.deepEqual(activeSkills(skills, cfg).map((s) => s.slug), ['alpha', 'beta'], 're-enabled skill restored cleanly');

  const pg = buildPluginsGraph({ skills, disabledSlugs: ['beta'], mcpConnections: [{ name: 'gdrive', enabled: true, state: 'connected', toolCount: 4 }] });
  assert.equal(pg.view, 'plugins');
  assert.ok(pg.nodes.some((n) => n.id === 'mcp-gdrive' && n.toggleable));
  assert.ok(pg.nodes.some((n) => n.id === 'skill-beta' && n.status === 'gray' && n.enabled === false));
  assert.ok(pg.nodes.every((n) => typeof n.label === 'string' && n.label), 'every plugin, connector and skill node has a name, not only an icon');

  let addedSpec = null;
  await addConnectorFromCatalog({
    mcp: { has: () => false, add: async (spec) => { addedSpec = spec; return { ok: true, tools: [] }; } },
    presetId: 'gdrive',
  });
  assert.equal(addedSpec?.name, 'gdrive', 'preset adds gdrive MCP server via safety-checked mcp.add');

  await assert.rejects(
    addConnectorFromCatalog({
      mcp: { has: () => false, probe: async () => ({ ok: false, error: 'boom' }), add: async () => ({ ok: true }) },
      presetId: 'chrome-devtools',
    }),
    /konnte nicht gestartet werden: boom/,
    'addConnectorFromCatalog probes first and fails cleanly when probe fails',
  );
  await assert.rejects(
    addConnectorFromCatalog({ mcp: { has: () => false }, presetId: 'chrome-devtools', allowActions: () => false }),
    /Dateibearbeitungen & Befehle erlauben/,
    'addConnectorFromCatalog respects allowActions for local command servers',
  );

  const hudConns = buildWallpaperConnectors({ mcpConnections: [{ name: 'gdrive', enabled: true, state: 'connected' }, { name: 'gcal', enabled: true, state: 'connected' }, { name: 'chrome-devtools', enabled: true, state: 'connected' }], activeProvider: 'local', localServers: [{ id: 'ollama', on: true }], filesStatus: 'green', chromeStatus: 'green' });
  assert.ok(hudConns.some((c) => c.id === 'gdrive' && c.label === 'Google Drive' && c.status === 'green'));
  assert.ok(hudConns.some((c) => c.id === 'gcal' && c.label === 'Kalender' && c.status === 'green'));
  assert.ok(hudConns.some((c) => c.id === 'gkeep' && c.label === 'Google Notiz' && c.status === 'green'));
  assert.ok(hudConns.some((c) => c.id === 'notebooklm' && c.label === 'NotebookLM' && c.status === 'green'));
  assert.ok(hudConns.some((c) => c.id === 'ollama' && c.status === 'green'));
  assert.ok(hudConns.some((c) => c.id === 'filesystem' && c.status === 'green'), 'Apps & PC lights up green when allowActions is on');

  const onlyChrome = buildWallpaperConnectors({ mcpConnections: [{ name: 'gdrive', enabled: true, state: 'connected' }], activeProvider: 'gemini', signedInProviders: ['gemini'], activeTargets: ['chrome'], chromeStatus: 'green' });
  assert.equal(onlyChrome.find((c) => c.id === 'chrome')?.active, true, 'active Chrome target highlighted with active beam');
  assert.equal(onlyChrome.find((c) => c.id === 'gemini')?.active, false, 'idle Gemini target is not active');
  assert.equal(onlyChrome.find((c) => c.id === 'gdrive')?.status, 'green', 'connected gdrive stays green even when idle');
  assert.equal(onlyChrome.find((c) => c.id === 'gdrive')?.active, false, 'idle connected gdrive has active=false');

  const wp = readRel('../../../jarvis/live-wallpaper.html');
  assert.ok(wp.includes('data-wf="open_settings"') && wp.includes('gear-btn'), 'HUD has bottom-right settings gear button');
  assert.ok(wp.includes('data-wf="open_chat"') && wp.includes('data-wf="toggle_mic"') && wp.includes('data-wf="snap_area"') && wp.includes('data-wf="toggle_live"'), 'HUD includes Chat/Mic/Screen/Live buttons');
  assert.ok(wp.includes('data-wf="__sc_toggle__"') && wp.includes('__wallpaperToggleShortcuts'), 'HUD includes the Shortcuts window toggle');
  assert.ok(/class="hud-tr">\s*<span id="brain-bars"[^>]*>(<i><\/i>){4}<\/span>\s*<div id="sc-box"/.test(wp) && wp.includes('dot-btn yellow'), 'Shortcuts open from the small yellow button at the top right, beside the model (after the local model\'s four bars)');
  assert.ok(wp.includes("'localBrain' in msg") && wp.includes('function renderBrain'), 'the four bars follow the local model loading');
  assert.ok(!wp.includes('data-wf="viz_plugins"') && !wp.includes('data-wf="viz_data"') && wp.includes('brand-icons.js') && !wp.includes('id="hud-conns"'), 'data access and plugins live behind the Konnektoren button, not in the card');
  assert.ok(wp.includes('dot-btn magenta hot-target" data-wf="__md_toggle__"') && wp.includes('__wallpaperToggleModels') && !wp.includes('btn-hud-local') && !wp.includes('toggle_local'), 'the magenta dot opens the model window (no Model button in the quick row)');
  assert.match(wpRs, /__md_toggle__[\s\S]*__wallpaperToggleModels/, 'wallpaper.rs relays the model dot to the HUD');
  const sk = readRel('../sidekick.mjs');
  assert.ok(sk.includes("String(m.id).startsWith('model:')") && /models: MENU_PROVIDERS/.test(sk), 'sidecar sends the HUD its models and takes a model: pick');

  const viz = readRel('../../../jarvis/viz-3d.html');
  assert.ok(viz.includes('data-view="plugins"') && viz.includes('btn-add-conn') && viz.includes('btn-add-skill') && viz.includes('spriteCanvas') && !viz.includes('btn-pop') && viz.includes('function syncAddButtons'), 'viz-3d includes brand sprites, add drawers (only on their tab) & Plugins tab, no Extra-Fenster');
  assert.ok(fs.existsSync(fileURLToPath(new URL('../../../jarvis/brand-icons.js', import.meta.url))), 'brand-icons.js exists');

  const { STABLE_GEMINI_MODELS, registerStableGeminiModels } = await import('../connectors-catalog.mjs');
  const reg = new Map();
  registerStableGeminiModels({ getModel: (id) => reg.get(id), registerRuntimeModels: (ms) => ms.forEach((m) => reg.set(m.id, m)) });
  assert.ok(reg.has('gemini-2.5-flash') && reg.has('gemini-2.5-flash-lite'), 'stable Gemini 2.5 Flash models registered');
  assert.equal(STABLE_GEMINI_MODELS.every((m) => m.authStorageKeys?.includes('gemini-api')), true);

  const hudHtml = readRel('../../../jarvis/live-wallpaper.html');
  assert.ok(hudHtml.includes('data-wf="viz_connectors"') && hudHtml.includes('data-wf="command_center"') && hudHtml.includes('data-wf="viz_brain"'), 'merged Hub & Brain + Kanban + viz_brain dropdown in HUD');
  assert.ok(hudHtml.includes('class="ide-row"') && hudHtml.includes('id="btn-hud-ag"') && hudHtml.includes('data-wf="connect_antigravity"'), 'HUD Antigravity connection button present');
  assert.ok(hudHtml.includes('id="btn-hud-cc"') && hudHtml.includes('data-wf="connect_claude_code"') && hudHtml.includes('msg.ideSession'), 'HUD Claude Code connection button & state sync present');
  assert.ok(hudHtml.includes('id="hud-collapse-btn"') && hudHtml.includes('data-wf="__hud_toggle__"') && hudHtml.includes('id="hud-body"') && hudHtml.includes('__wallpaperToggleHud') && hudHtml.includes('jarvis.hud.collapsed'), 'Live-HUD card is collapsible with persistent state and button relay');
  assert.match(wpRs, /__hud_toggle__[\s\S]*__wallpaperToggleHud/, 'wallpaper.rs relays the HUD collapse toggle click');
  assert.ok(hudHtml.indexOf("menuOpen ? document.querySelectorAll('.wf-opt')") < hudHtml.indexOf('...fixed'), 'open dropdown options precede fixed hot-targets in hit testing');

  const hostJs = readRel('../../../jarvis/host.js');
  assert.ok(hostJs.includes('m.returnChoice') && hostJs.includes('ask.returnChoice'), 'host.js supports returnChoice multi-option pickers');

  const sidekickSrc = readRel('../sidekick.mjs');
  assert.ok(sidekickSrc.includes('connectIdeSession') && sidekickSrc.includes('ideSession:') && sidekickSrc.includes('activeIde: () => activeIde'), 'sidekick wires HUD IDE connection picker & activeIde');
  assert.equal(sidekickSrc.match(/createLiveGadgetManager\(/g)?.length, 1, 'only one module-level liveGadgets manager exists');
}

console.log('workflows-wallpaper tests: passed');
