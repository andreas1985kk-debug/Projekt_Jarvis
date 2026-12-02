# Contract: Graph-Welt-Knoten & Circuit-Breaker (`nlm-circuit.mjs`)

**Module**: `nlm-circuit.mjs`, `mcp.mjs`, `command-graph.js`

## 1. Einheitliches Knoten-Interface (`ConnectorNode`)

Jeder Dienst in der Graph-Welt (NotebookLM, Google Drive, Second Brain, Kanban, Hands, MCP-Server, KI-Agenten) stellt dieselbe Status-Projektion bereit:

```js
{
  id: 'notebooklm',
  kind: 'connector',
  label: 'NotebookLM',
  enabled: true,
  health: 'green',           // green | yellow | red | gray
  circuitState: 'closed',    // closed | half_open | open
  statusMessage: 'Circuit Closed · Session OK',
  metrics: { latencyMs: 420, failures: 0, spentEur: 0 },
  quickActions: [
    { id: 'renew_session', label: 'Session erneuern' },
    { id: 'enable_fallback', label: 'Fallback aktivieren' },
  ],
}
```

## 2. Circuit-Breaker-Regeln (`nlm-circuit.mjs`)

- **Closed**: Normale Ausführung gegen die NotebookLM-Session-Bridge. Timeout pro Aufruf begrenzt (Standard `15_000 ms` für Metadaten, asynchrones Polling für Audio-/Video-Generation), blockiert niemals den Sidecar-Event-Loop.
- **Open (bei abgelaufenem Cookie, Auth-401/403 oder DOM-Selector-Fehler)**:
  - Graph-Knoten schaltet sofort auf **Gelb** (Warnung / Fallback aktiv) oder **Rot** („Session erneuern“).
  - Aufrufe werden nicht gegen die kaputte Session gestaut, sondern liefern sofort ein strukturiertes `{ ok: false, fallback: 'secondbrain_web' }` zurück.
- **Half-Open**: Nach Cooldown oder Nutzerklick auf `renew_session` prüft genau 1 Probe-Call; bei Erfolg zurück nach `Closed` (**Grün**).

## 3. Erweiterung um neue Konnektoren / MCPs

1. Eintrag in `~/Jarvis/Data/mcp.json` (über `mcp.mjs` + `safety.mjs` `checkMcpServer`) oder Registrierung als `ConnectorNode`.
2. Graph-Welt zeigt den neuen Knoten automatisch im radialen Außenring inkl. 1-Klick-Toggle (`enabled: true/false`) und Ampel-Status — keine UI-Codeänderung pro Dienst erforderlich.
