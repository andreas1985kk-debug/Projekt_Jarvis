// Live Three.js 3D graph payloads for the dedicated visualization windows:
// 1) Connectors (Konnektoren), 2) Brain architecture (Gehirn), 3) Data & permissions map (Datenzugriffe), 4) Plugins & Skills.
import { readdirSync, statSync } from 'node:fs';
import path from 'node:path';
import { CONNECTOR_CATALOG, SKILL_CATALOG } from './connectors-catalog.mjs';

/** The second brain's folders (from brainLayout) with how many documents each holds and the newest few, and its
 *  single files (rules, index). Only names and counts: nothing is read. */
export function brainDocs(layout = [], perFolder = 4) {
  const out = [];
  for (const x of layout) {
    if (!x.dir) { out.push({ key: x.key, label: path.basename(x.path), path: x.path, dir: false, docs: [], count: 0 }); continue; }
    let files = [], folders = 0;
    try {
      for (const e of readdirSync(x.path, { withFileTypes: true })) {
        if (e.name.startsWith('.')) continue;
        if (e.isDirectory()) { folders++; continue; }
        if (!e.isFile()) continue;
        let t = 0; try { t = statSync(path.join(x.path, e.name)).mtimeMs; } catch {}
        files.push({ name: e.name, t });
      }
    } catch { continue; }
    files.sort((a, b) => b.t - a.t);
    out.push({ key: x.key, label: x.label || x.key, path: x.path, dir: true, count: files.length, folders, docs: files.slice(0, perFolder).map((f) => f.name) });
  }
  return out;
}

/** Build 3D graph data for connected MCP integrations, A2A agents, and local model servers. */
export function buildConnectorsGraph({ agents = [], connectors = [], mcpConnections = [], localServers = [] } = {}) {
  const nodes = [
    { id: 'hub', group: 'hub', brand: 'hub', brandColor: '#78ffe2', label: 'Jarvis A2A-Hub', status: 'green', detail: `${agents.length} Agenten · ${connectors.length + mcpConnections.length} Konnektoren`, ring: 0 },
    ...agents.map((a) => ({
      id: `agent-${a.id}`, group: 'agent', brand: a.id, label: a.label || a.id,
      status: a.health || 'green', detail: `Agent · ${a.localOnly ? 'Lokal (Privat)' : 'Cloud/Hybrid'}`, ring: 1,
    })),
    ...connectors.map((c) => ({
      id: `conn-${c.id}`, group: 'connector', brand: c.id, label: c.label || c.id,
      status: c.enabled === false ? 'gray' : (c.health || 'green'),
      detail: `${c.statusMessage || 'A2A Konnektor'} · Circuit: ${c.circuitState || 'closed'}`,
      ring: 2, toggleable: true, toggleKind: 'a2a', targetId: c.id, enabled: c.enabled !== false,
    })),
    ...mcpConnections.map((m) => ({
      id: `mcp-${m.name}`, group: 'mcp', brand: m.name, label: m.name,
      status: !m.enabled ? 'gray' : m.state === 'connected' ? 'green' : m.state === 'error' ? 'red' : 'yellow',
      detail: `MCP-Server · Status: ${m.state || 'bereit'} (${m.toolCount || 0} Tools)`,
      ring: 2, toggleable: true, toggleKind: 'mcp', targetId: m.name, enabled: !!m.enabled, state: m.state, removable: true,
    })),
    ...localServers.map((s) => ({
      id: `srv-${s.id || s.label}`, group: 'local', brand: 'ollama', label: s.label,
      status: s.on ? 'green' : 'gray', detail: `Lokaler Server · ${s.baseUrl || '127.0.0.1'}`, ring: 2,
    })),
  ];
  const links = nodes.slice(1).map((n) => ({ from: 'hub', to: n.id, color: n.status === 'green' ? 'emerald' : n.status === 'yellow' ? 'amber' : n.status === 'red' ? 'red' : 'slate' }));
  return {
    view: 'connectors',
    title: 'Konnektoren & Agenten (3D)',
    subtitle: `${nodes.length - 1} angebundene Knoten`,
    nodes,
    links,
    connectorCatalog: CONNECTOR_CATALOG,
    skillCatalog: SKILL_CATALOG,
  };
}

/** Build 3D cognitive architecture graph of Jarvis's brain modules, memory, safety, and voice/vision senses. */
export function buildBrainGraph({
  lookName = 'JARVIS', modelLabel = '', outputLang = 'de', lite = false,
  subagentsOn = false, factsCount = 0, commitmentsCount = 0, skillsCount = 0, voiceOn = true, handsOk = false,
  brainName = '', docs = [],
} = {}) {
  const nodes = [
    { id: 'core', group: 'hub', label: `${lookName} Kern`, status: 'green', detail: `sidekick.mjs · Modell: ${modelLabel || 'Auto'} · Sprache: ${outputLang.toUpperCase()}`, ring: 0 },
    { id: 'router', group: 'logic', label: 'Privacy & Modell-Router', status: 'green', detail: `${lite ? 'Lite-Modus' : 'Vollmodus'} · Lokal vs. Cloud Weiche`, ring: 1 },
    { id: 'safety', group: 'shield', label: 'Safety-Gate (safety.mjs)', status: 'green', detail: 'Prüft jeden Datei-, Shell-, URL- & App-Zugriff', ring: 1 },
    { id: 'context', group: 'logic', label: 'Context & Budget-Wächter', status: 'green', detail: '80% Checkpoint-Übergabe & Euro-Budget-Limit', ring: 1 },
    { id: 'memory', group: 'memory', label: `Gedächtnis (${factsCount})`, status: 'green', detail: `${factsCount} Fakten · ${commitmentsCount} Aufgaben (store.mjs)`, ring: 2 },
    { id: 'skills', group: 'skill', label: `Skills (${skillsCount})`, status: 'green', detail: 'Wiederverwendbare Abläufe & 1-Klick-Workflows', ring: 2 },
    { id: 'voice', group: 'sense', label: 'Stimme & Sprache', status: voiceOn ? 'green' : 'gray', detail: 'Parakeet STT + Fish/Gemini/VoiceStudio TTS', ring: 2 },
    { id: 'hands', group: 'sense', label: 'Bildschirm & Hands', status: handsOk ? 'green' : 'yellow', detail: 'UI Automation, Desktop-Icons, Zeichnen & OCR', ring: 2 },
    { id: 'swarm', group: 'agent', label: 'Subagenten & Kanban', status: subagentsOn ? 'green' : 'cyan', detail: 'Worktree-Isolation & Verify-Gate', ring: 2 },
  ];
  const links = [
    { from: 'core', to: 'router', color: 'cyan' },
    { from: 'core', to: 'safety', color: 'emerald' },
    { from: 'core', to: 'context', color: 'cyan' },
    { from: 'router', to: 'swarm', color: 'cyan' },
    { from: 'router', to: 'memory', color: 'amber' },
    { from: 'core', to: 'skills', color: 'cyan' },
    { from: 'core', to: 'voice', color: 'emerald' },
    { from: 'safety', to: 'hands', color: 'emerald' },
    { from: 'memory', to: 'skills', color: 'amber' },
  ];
  // The second brain: its folders and the newest documents in each, so the brain shows the user's own data.
  nodes.push({ id: 'sb', group: 'memory', brand: 'folder', label: brainName ? `Second Brain · ${brainName}` : 'Second Brain (Aus)', status: brainName ? 'green' : 'gray', detail: brainName ? `${docs.filter((d) => d.dir).length} Ordner · ${docs.reduce((n, d) => n + d.count, 0)} Dokumente` : 'Noch kein Second Brain gewählt (Einstellungen → Second brain)', ring: 1 });
  links.push({ from: 'memory', to: 'sb', color: 'amber' });
  for (const d of docs) {
    const id = `sb-${d.key}`;
    nodes.push({ id, group: d.dir ? 'folder' : 'memory', brand: 'folder', label: d.label, status: d.key === 'raw' ? 'amber' : 'green', detail: d.dir ? `${d.count} Dokumente${d.folders ? ` · ${d.folders} Unterordner` : ''} · ${d.path}` : d.path, ring: 2 });
    links.push({ from: 'sb', to: id, color: d.key === 'raw' ? 'amber' : 'emerald' });
    d.docs.forEach((name, i) => {
      const did = `${id}-doc${i}`;
      nodes.push({ id: did, group: 'memory', brand: 'folder', label: name, status: 'cyan', detail: `Dokument in ${d.label} · ${d.path}`, ring: 3 });
      links.push({ from: id, to: did, color: 'cyan' });
    });
  }
  return {
    view: 'brain',
    title: 'Jarvis Gehirn-Architektur (3D)',
    subtitle: `${nodes.length} aktive kognitive Schichten`,
    nodes,
    links,
  };
}

/** Build 3D data-access & security boundary graph showing every folder, vault, and permission gate. */
export function buildDataAccessGraph({
  workdir = '~/Jarvis', dataDir = '~/Jarvis/Data', secondBrain = null,
  mcpConnections = [], allowActions = false, skipAllow = false, handsOk = false,
} = {}) {
  const sbRoot = secondBrain?.using?.root || secondBrain?.saved?.root || '';
  const nodes = [
    { id: 'gate', group: 'hub', label: 'Datenzugriff & Safety', status: 'green', detail: `Aktionen/Schreiben: ${allowActions ? (skipAllow ? 'AN (Auto)' : 'AN (mit Rückfrage)') : 'NUR LESEN'}`, ring: 0 },
    { id: 'data', group: 'shield', label: 'Daten-Tresor (Data/)', status: 'amber', detail: `${dataDir} · Einstellungen, Logs & Keys (für Agenten schreibgeschützt)`, ring: 1 },
    { id: 'projects', group: 'folder', label: 'Projekte (projects/)', status: allowActions ? 'green' : 'cyan', detail: `${workdir}/projects · Neue Projektordner & Arbeitsdateien`, ring: 1 },
    { id: 'brain_root', group: 'memory', label: sbRoot ? 'Second Brain Ordner' : 'Second Brain (Aus)', status: sbRoot ? 'green' : 'gray', detail: sbRoot || 'Noch kein Second Brain gewählt', ring: 1 },
    { id: 'sb_raw', group: 'shield', label: '_raw (Nur Lesen)', status: sbRoot ? 'amber' : 'gray', detail: 'Unveränderliche Belege: Agent darf nur lesen, nie überschreiben', ring: 2 },
    { id: 'sb_ctx', group: 'memory', label: '_context & _research', status: sbRoot ? 'green' : 'gray', detail: 'Wissens-Wiki, Recherchen & Notizen', ring: 2 },
    { id: 'screen', group: 'sense', label: 'Screen & Desktop-Icons', status: handsOk ? 'cyan' : 'gray', detail: 'Live-Icon-Geometrie & Screenshots (nach Bedarf)', ring: 2 },
    ...mcpConnections.slice(0, 6).map((m) => ({
      id: `ext-${m.name}`, group: 'mcp', label: `MCP: ${m.name}`,
      status: m.enabled && m.state === 'connected' ? 'green' : 'gray',
      detail: `Externe Datenquelle (${m.state || 'bereit'})`, ring: 2,
    })),
  ];
  const links = nodes.slice(1).map((n) => ({
    from: n.id === 'sb_raw' || n.id === 'sb_ctx' ? 'brain_root' : 'gate',
    to: n.id,
    color: n.group === 'shield' ? 'amber' : n.status === 'green' ? 'emerald' : 'cyan',
  }));
  return {
    view: 'data',
    title: 'Datenzugriffe & Schutzgrenzen (3D)',
    subtitle: `${nodes.length - 1} Datenquellen & Tresore`,
    nodes,
    links,
  };
}
