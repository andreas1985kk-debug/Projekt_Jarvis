# Data Model: Jarvis Multi-Agent & Graph-World Plattform

Alle persistenten Dateien nutzen atomares Schreiben analog `showcase/tauri/sidecar/store.mjs` (`writeJson` / `readJson`) und strenge Schema-Validierung (`zod`).

---

## 1. `KanbanCard` (`projects/board/<id>.json`)

| Feld | Typ / Constraint | Beschreibung |
| :--- | :--- | :--- |
| `id` | `string` (`/^TASK-[0-9]{3,}$/`) | Eindeutige Karten-ID, unveränderlich nach Anlage. |
| `title` | `string` (1..120 Zeichen) | Kurztitel der Aufgabe. |
| `status` | Enum: `ready \| in_progress \| handoff \| verify \| merge_dry_run \| review \| blocked \| done` | Aktueller Zustand in der Zustandsmaschine. |
| `goal` | `string` (1..2000 Zeichen) | Konkretes, prüfbares Ziel der Änderung. |
| `acceptanceCriteria` | `string[]` (min. 1 Eintrag) | Abnahmekriterien für Review & Verify. |
| `assignedChain` | `string[]` (Default: `["claude", "codex", "gemini", "ollama"]`) | Geordnete Liste registrierter `AgentCard.id`-Einträge. |
| `activeAgent` | `string \| null` | Aktuell verantwortlicher Agent oder `null` in `ready`/`done`. |
| `worktree` | `{ branch: string, path: string, baseCommit: string, lastCommit: string }` | Zugeordneter isolierter Git-Worktree und Branch (`feat/<id>-<slug>`). |
| `scope` | `{ touchedFiles: string[], doNotTouch: string[] }` | Erlaubte/berührte Dateien sowie gesperrte Bereiche. |
| `handoff` | `HandoffPacket \| null` | Letzter Checkpoint oder deterministischer Notfall-Handoff. |
| `verify` | `{ commands: string[], immutableByAgent: true, maxRetries: 3, attempts: number, lastErrorLog: string, changedTestFiles: string[] }` | **Sicherheits-Constraint**: `commands` und `immutableByAgent` dürfen von KI-Agenten niemals überschrieben werden (`safety.mjs`-Sperre). |

---

## 2. `HandoffPacket` (eingebettet in `KanbanCard.handoff` & gespiegelt nach `ACTIVE_HANDOFF.md`)

| Feld | Typ / Constraint | Beschreibung |
| :--- | :--- | :--- |
| `mode` | Enum: `graceful \| emergency_deterministic` | Normale KI-Übergabe vs. Null-Token-Crash-/429-Fallback. |
| `reason` | Enum: `context_80pct \| rate_limit \| budget_soft_cap \| manual_drag \| crash \| escalation` | Auslöser des Handoffs. |
| `contextPct` | `number` (`0..100`) | Gemessene oder heuristisch geschätzte Kontext-Auslastung. |
| `entryPoint` | `{ file: string, symbol: string, line: number }` | Exakter Einstiegspunkt laut `REPO_MAP.md` / letztem Diff. |
| `completedSteps` | `string[]` | Bereits abgeschlossene Teilschritte (aus laufenden Checkpoints). |
| `nextStep` | `string` | Nächster unmittelbar ausführbarer Schritt. |
| `rejectedApproaches` | `string[]` | Verworfene Ansätze (z. B. `Kein synchrones execSync`). |
| `openQuestions` | `string[]` | Offene Rückfragen an den Nutzer oder den Folgeagenten. |
| `gitSnapshot` | `{ statusSummary: string, diffStat: string, lastHunks: string, terminalTail: string }` | Bei `emergency_deterministic` automatisch ohne KI-Tokens befüllt. |

---

## 3. `AgentCard` & `A2ATask` (`a2a-bus.mjs`)

### `AgentCard`
| Feld | Typ / Constraint | Beschreibung |
| :--- | :--- | :--- |
| `id` | `string` (`/^[a-z0-9-]+$/`) | Eindeutige Kennung (z. B. `claude`, `codex`, `gemini`, `ollama`). |
| `label` | `string` | Anzeigename in Board & Graph-Welt. |
| `capabilities` | `string[]` (`code`, `review`, `research`, `local_private`, `vision`) | Deklarierte Fähigkeiten für Routing & Privat-Weiche. |
| `localOnly` | `boolean` | `true` für lokales Ollama (Ziel für `privacy-router.mjs` und `budget.mjs`). |
| `costPer1kEur` | `{ input: number, output: number }` | Kostensätze in Euro für `budget.mjs` (`0` bei lokal). |
| `health` | Enum: `green \| yellow \| red` | Live-Status (Cooldown / Limit / OK) für die Graph-Welt. |

### `A2ATask`
| Feld | Typ / Constraint | Beschreibung |
| :--- | :--- | :--- |
| `taskId` | `string` | Eindeutige Task-UUID auf dem Bus. |
| `cardId` | `string` | Referenz auf `KanbanCard.id`. |
| `agentId` | `string` | Ausführende `AgentCard.id`. |
| `state` | Enum: `queued \| running \| handoff_requested \| completed \| failed \| cancelled` | Aktueller Bus-Task-Zustand. |
| `worktreePath` | `string` | Absoluter Pfad des isolierten Worktrees. |
| `contextSignals` | `{ apiPct: number \| null, heuristicPct: number, limitActive: boolean }` | Kombinierte 3-Signal-Telemetrie aus `context-monitor.mjs`. |

---

## 4. `ConnectorNode` & `CircuitState` (Graph-Welt & `nlm-circuit.mjs`)

| Feld | Typ / Constraint | Beschreibung |
| :--- | :--- | :--- |
| `id` | `string` | z. B. `notebooklm`, `gdrive`, `secondbrain`, `kanban`, `hands` oder MCP-Servername. |
| `kind` | Enum: `connector \| memory \| board \| agent \| mcp` | Typ für Gruppierung in der radialen Graph-Welt. |
| `enabled` | `boolean` | Zustand des 1-Klick-Toggles im Command-Center. |
| `health` | Enum: `green \| yellow \| red \| gray` | Ampel-Zustand (`gray` = deaktiviert). |
| `circuitState` | Enum: `closed \| half_open \| open` | Circuit-Breaker-Status (`open` blockiert Aufrufe & triggert Fallback). |
| `statusMessage` | `string` | Kurzer Klartext (z. B. `Session erneuern`, `2 Worktrees aktiv`). |
| `quickActions` | `Array<{ id: string, label: string }>` | Aktionen im Knoten-Inspektor (z. B. `renew_session`, `enable_fallback`). |

---

## 5. `RepoMapIndex` (`REPO_MAP.md`), `BudgetLedger` & `PrivacyPolicy`

- **`RepoMapIndex`**: Pro Quelldatei (`js/mjs/ts/rs/py`) werden `{ file, exports: [{ symbol, line }], imports: string[] }` erfasst und kompakt nach `REPO_MAP.md` serialisiert (Null-Token-Regex/AST-Scan).
- **`BudgetLedger`** (`~/Jarvis/Data/budget.json`): `{ month: "YYYY-MM", spentEur: number, limitEur: number, warnPct: number, softCapActive: boolean, byAgent: Record<string, number> }`.
- **`PrivacyPolicy`** (`~/Jarvis/Data/privacy.json`): `{ textPatterns: string[], windowBlacklist: Array<{ processName?: string, titleRegex?: string }>, placeholderMode: "black_frame" }`.
