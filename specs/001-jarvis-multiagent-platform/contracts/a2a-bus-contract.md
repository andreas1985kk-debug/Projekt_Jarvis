# Contract: In-Process A2A-Bus & `localhost` JSON-RPC/SSE Adapter

**Modul**: `showcase/tauri/sidecar/a2a-bus.mjs`

## 1. Agent-Registrierung (`registerAgent`)

Jede KI-Engine (oder künftige Erweiterung) registriert eine `AgentCard` plus `runner`:

```js
bus.registerAgent({
  card: {
    id: 'claude',
    label: 'Claude Code',
    capabilities: ['code', 'review'],
    localOnly: false,
    costPer1kEur: { input: 0.003, output: 0.015 },
    health: 'green',
  },
  async execute(task, { onProgress, onCheckpoint, signal }) {
    // Führt task im isolierten task.worktreePath aus
    // Meldet Fortschritt & Token-Events über onProgress({ tokensPct, step, files })
    return { status: 'completed' | 'handoff_requested' | 'failed', summary, entryPoint };
  }
});
```

## 2. In-Process Events

| Event | Payload | Verbraucher |
| :--- | :--- | :--- |
| `task.dispatched` | `{ taskId, cardId, agentId, worktreePath }` | `kanban.mjs`, Graph-Welt |
| `task.progress` | `{ taskId, step, contextSignals }` | `context-monitor.mjs`, Command-Center |
| `task.checkpoint` | `{ taskId, completedSteps, nextStep, entryPoint }` | `handoff-packer.mjs` |
| `task.handoff` | `{ taskId, cardId, fromAgent, toAgent, mode, reason }` | `kanban.mjs`, Orb-Status |
| `task.finished` | `{ taskId, cardId, status, error }` | `kanban.mjs` → `verify` |

## 3. Dünner `localhost` JSON-RPC 2.0 & SSE Adapter

- **Bindung**: strikt `127.0.0.1` auf lokalem Port (kein externes Netzwerk-Binding).
- **JSON-RPC Methoden**:
  - `agent.list` → liefert alle registrierten `AgentCard[]` inkl. `health` und Cooldown.
  - `task.dispatch` → startet `A2ATask` für eine Kanban-Karte.
  - `task.cancel` → bricht laufenden Task sauber via `AbortSignal` ab.
- **SSE Stream** (`GET /events`): streamt obige Bus-Events als JSON-Lines an das Command-Center-UI (`command-graph.js` / `command-kanban.js`).

## 4. Erweiterungs-Vertrag (Neuen Agenten andocken)

Um später einen neuen Agenten (z. B. `deepseek`, `mistral-vibe`, `custom-cli`) hinzuzufügen:
1. Neue ~150-Zeilen-Adapterdatei unter `showcase/tauri/sidecar/<name>.mjs` anlegen.
2. `registerAgent(...)` beim Bus-Bootstrap aufrufen.
3. Optional `id` in `assignedChain` einer Karte eintragen — **keine** Änderung in `kanban.mjs` oder `handoff-packer.mjs` nötig.
