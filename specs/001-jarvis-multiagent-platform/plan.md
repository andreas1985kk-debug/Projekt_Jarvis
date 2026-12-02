# Implementation Plan: Jarvis Multi-Agent & Graph-World Plattform

**Branch**: `001-jarvis-multiagent-platform` | **Date**: 2026-12-01 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `specs/001-jarvis-multiagent-platform/spec.md` & Konsolidierter Masterplan `jarvis-multiagent-plan.md` (v1.1, Q1–Q17)

## Summary

Umbau und Erweiterung eines Forks von `EricTechPro/jarvis` (Tauri 2 + Node.js >= 22 ESM Sidecar) zu einer modular erweiterbaren Multi-Agent- & Graph-World-Plattform in 4 aufeinander aufbauenden Phasen (Kanban-First für eigenes Dogfooding ab Phase 2):

1. **Phase 1 (MVP / US1 & US5)**: Fork von `EricTechPro/jarvis`, Null-Token-Indexer (`repo-map.mjs`), Windows-gehärteter Worktree-Manager (`worktree.mjs`), Git-versioniertes Kanban (`kanban.mjs`), zweistufiger Handoff-Packer (`handoff-packer.mjs`), 3-Signal-Kontext-Wächter (`context-monitor.mjs`), entkoppelter A2A-Bus (`a2a-bus.mjs`) und manipuliersicheres Verify-Gate (`safety.mjs`-Erweiterung) + Minimal-Board.
2. **Phase 2 (US3)**: Dediziertes Tauri Command-Center-Fenster (`command-center.html` + JS/Rust-Anbindung) mit radialer Graph-Welt (1-Klick-Toggles, Health-Ampel, Knoten-Inspektor), Drag-&-Drop-Kanban inkl. Test-Diff-Rotmarkierung und Medien-Player-Slot.
3. **Phase 3 (US4)**: OAuth-Google-Drive-MCP-Preset + NotebookLM-Bridge mit Circuit-Breaker (`nlm-circuit.mjs`), automatische lokale Ablage unter `_research/<datum>-<thema>/` und Audio-/Video-Playback.
4. **Phase 4 (US5 / Privacy & Budget)**: Text-Privat-Weiche (`privacy-router.mjs`), Windows-Fenster-Blacklist für Live-Vision (`privacy-screen.mjs`), Euro-Budget-Wächter (`budget.mjs` mit Soft-Cap auf Ollama ohne Live-Voice-Abbruch) und End-to-End-Regressionstests.

---

## Technical Context

**Language/Version**: Node.js `v26.14.0` (Minimum `>= 22`, ESM `.mjs`), Rust `edition 2021` (Tauri 2 `src-tauri`, Toolchain vor Phase-1-Tauri-Builds noch zu installieren), Vanilla HTML/CSS/ES6-Browser-JS (`showcase/jarvis`)  
**Primary Dependencies**: `@anthropic-ai/claude-agent-sdk` (`0.3.321`), `@google/genai` (`3.6.1`), `@kenkaiiii/gg-agent` / `gg-ai` / `gg-core` / `ggcoder` (`5.108.0`), `zod` (`4.6.7`), `tauri` (`=2.12.5`), `esbuild` (`0.28.2`), `c8` (`12.0.0`)  
**Storage**: Lokale Git-versionierte JSON + Markdown-Karten (`projects/board/<id>.json`, `ACTIVE_HANDOFF.md`, `REPO_MAP.md`), atomare JSON-Stores über `store.mjs` (`writeJson`, `readJson`), Second Brain (`_raw` read-only, `_context`, `_research`, `projects`)  
**Testing**: `node test/run.mjs` (Sidecar Unit- & Integrationstests mit Fake-Harnesses), `cargo test` (`src-tauri` / `hands-win` sobald Rust installiert)  
**Target Platform**: Windows 11 (`win32`) primär, kompatibel zu macOS / Linux (`EricTechPro/jarvis`)  
**Project Type**: Tauri 2 Desktop Companion App + Node.js Sidecar + lokaler In-Process/JSON-RPC Event-Bus  
**Performance Goals**: Deterministischer Crash-Handoff < 2 s ohne KI-Tokens; `repo-map.mjs` Scan < 1 s für typische Sidecar-/UI-Repos; Circuit-Breaker Failover < 5 s; Null Blockade des Live-Voice-WebSockets (kein `execSync` im Hot-Path)  
**Constraints**: Strikte Dateigröße **~150–180 Zeilen Kernlogik** pro neuem Modul; `verify.commands` nicht durch Agenten veränderbar; `maxVerifyRetries: 3`; kein `--no-verify`; PowerShell-`.ps1`-Wrapper unter Windows meiden (`.cmd` / direktes `execFile`); kein Produktivcode vor explizitem `Go Phase 1` (`Q11`)  
**Scale/Scope**: 11 neue Sidecar-/UI-Module, 1 gehärtetes Modul (`safety.mjs`), Tauri-Window-Bindings, ~25+ neue Unit-/Integrations-Testdateien über 4 Phasen

---

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Prinzip | Prüfung | Status |
| :--- | :--- | :--- |
| **I. Strikt modulare Erweiterbarkeit** | Alle 11 neuen Module halten die ~150–180-Zeilen-Grenze ein; reine Logik getrennt von I/O; Registries für Agenten (`AgentCard`) & Konnektoren (`ConnectorNode`). | PASS |
| **II. Entkoppelte Bus- & Konnektor-Verträge** | `a2a-bus.mjs` (In-Process + `localhost` JSON-RPC/SSE) und `nlm-circuit.mjs` über Verträge unter `contracts/` spezifiziert. | PASS |
| **III. Test-First, Verify-Gate & Manipulationsschutz** | `verify.commands` schreibgeschützt (`safety.mjs`); Test-Diff-Rotmarkierung; `maxVerifyRetries: 3` Reißleine nach `Blocked`. | PASS |
| **IV. Safety-First & Dual-Privat-Weiche** | Alle Dateizugriffe, Commands und URLs laufen durch `safety.mjs`; `_raw` bleibt read-only; Text- + Vision-Privat-Weiche (Phase 4) abgedeckt. | PASS |
| **V. Worktree-Isolation & Windows-Härtung** | `worktree.mjs` erzwingt `CARGO_TARGET_DIR`, Junctions/Shared-Store, Process-Kill-Teardown, `.cmd`/Node-Spawn und `MergeDryRun`. | PASS |
| **VI. Planungs-, Budget- & Freigabe-Disziplin** | Reiner Spec-Kit-Plan ohne Codeänderungen (`Q11`); Merge erst nach Klick-/Sprach-Freigabe; Budget-Soft-Cap schont Live-Voice. | PASS |

---

## Modularität & langfristige Erweiterbarkeit (Design-Garantie)

Um sicherzustellen, dass Jarvis auch lange nach Phase 4 sauber erweitert werden kann:

1. **Plugin-fähige Agenten (`a2a-bus.mjs`)**: Jeder KI-Provider implementiert genau ein kleines Adapter-Objekt (`AgentCard` mit `id`, `capabilities`, `costModel`, `execute(task, ctx)`). Ein neues Modell (z. B. ein weiterer lokaler Runner oder Cloud-Agent) wird in einer eigenen ~120-Zeilen-Datei registriert, ohne `kanban.mjs`, `sidekick.mjs` oder `handoff-packer.mjs` anzufassen.
2. **Deklarative Graph-Knoten (`command-center.html` + Registry)**: Neue Konnektoren (GitHub, Mail, Notion, Kalender, beliebige MCP-Server) melden einen standardisierten `ConnectorNode`-Status (`id`, `label`, `health`, `toggle()`, `inspect()`, `quickActions`). Die Graph-Welt rendert sie dynamisch im Radial-Layout.
3. **Erweiterbare Regel-Tabellen (`safety.mjs`, `privacy-router.mjs`, `privacy-screen.mjs`)**: Neue Pfad-Regeln, PII-Pattern oder Windows-Prozess-Blacklists liegen in kompakten Konfigurations-/Regellisten statt verschachtelter `if/else`-Ketten.
4. **Saubere Dateigrenzen (~150–180 Zeilen)**: Wächst ein Modul (z. B. Kanban-UI oder Worktree-Lifecycle), wird in ein separates Submodul mit reinen Hilfsfunktionen geteilt. Bestehende Kerndateien (`sidekick.mjs`) erhalten nur dünne Hook-Aufrufe.

---

## Project Structure

### Documentation (this feature)

```text
specs/001-jarvis-multiagent-platform/
├── spec.md                              # Fachliche Anforderungen & Akzeptanzszenarien (US1–US5)
├── plan.md                              # Dieser technische Umsetzungsplan
├── research.md                          # Real-Audit der Jarvis-Basis & Windows-Toolchain
├── data-model.md                        # Entitäten, Schemas & Feld-Constraints
├── quickstart.md                        # Prüf- & Validierungsschritte pro Phase
├── checklists/
│   └── requirements.md                  # Spec-Qualitäts-Checkliste
├── contracts/
│   ├── a2a-bus-contract.md              # AgentCard-, Task- & JSON-RPC/SSE-Vertrag
│   ├── kanban-state-machine.md          # Zustandsautomat, Verify-Gate & MergeDryRun
│   └── connector-circuit-contract.md    # Graph-Knoten- & Circuit-Breaker-Vertrag
└── tasks.md                             # Abhängigkeitsgeordnete Aufgaben (T001–T047)
```

### Source Code (Ziel-Layout nach Fork von `EricTechPro/jarvis`)

```text
projects/board/                          # Git-versionierte Kanban-Karten (<id>.json + Notizen)
REPO_MAP.md                              # Automatischer Null-Token-Repo-Index
ACTIVE_HANDOFF.md                        # Aktuelle Übergabebrücke für übernehmende Agenten

showcase/tauri/src-tauri/src/
├── main.rs                              # Erweitert um Command-Center-Fenster & Tauri-Commands
└── sidecar.rs                           # Stdio-Routing zwischen Shell, Orb & Command-Center

showcase/tauri/sidecar/
├── sidekick.mjs                         # Dünne Integration der neuen Bus-/Safety-/Budget-Hooks
├── safety.mjs                           # [GEHÄRTET] + verify.commands-Sperre & Test-Diff-Erkennung
├── repo-map.mjs                         # [NEU Phase 1] Null-Token-Indexer (JS/TS/Rust/Python)
├── worktree.mjs                         # [NEU Phase 1] Git-Worktree + Windows-Lock/Cache-Härtung
├── kanban.mjs                           # [NEU Phase 1] Karten-Store, State-Machine, maxRetries: 3
├── handoff-packer.mjs                   # [NEU Phase 1] Checkpoints + deterministischer Crash-Handoff
├── context-monitor.mjs                  # [NEU Phase 1] 3-Signal-Kontext- & Limit-Monitor
├── a2a-bus.mjs                          # [NEU Phase 1] In-Process A2A-Bus + localhost JSON-RPC/SSE
├── nlm-circuit.mjs                      # [NEU Phase 3] NotebookLM-Bridge-Wrapper + Circuit-Breaker
├── privacy-router.mjs                   # [NEU Phase 4] Text-Privat-Weiche -> Ollama lokal
├── privacy-screen.mjs                   # [NEU Phase 4] Windows-Fenster-Blacklist -> Black-Frame
├── budget.mjs                           # [NEU Phase 4] Euro-Live-Tracking + Ollama-Softcap
└── test/                                # Unit- & Integrations-Tests (node test/run.mjs)

showcase/jarvis/
├── command-center.html                  # [NEU Phase 2] Zweites Tauri-Fenster (Graph + Kanban + Media)
├── command-graph.js                     # [NEU Phase 2] Radiale Graph-Welt + Ampel + Inspektor
├── command-kanban.js                    # [NEU Phase 2] Drag-&-Drop-Board + Test-Diff-Rotmarkierung
└── command-media.js                     # [NEU Phase 3] Audio-/Video-Player für _research/
```

**Structure Decision**: Übernahme der bestehenden Multi-Surface-Struktur von `EricTechPro/jarvis` (`src-tauri` + `sidecar` + `showcase/jarvis`). Da das Command-Center aus UI-Gründen getrennt bleibt, werden die UI-Skripte auf 3 fokussierte Dateien (`command-graph.js`, `command-kanban.js`, `command-media.js`) unter ~180 Zeilen Kernlogik gesplittet.

---

## Complexity Tracking

| Entscheidung / Zusatzschicht | Warum nötig | Einfachere Alternative verworfen weil |
| :--- | :--- | :--- |
| Aufteilung Command-Center-JS in 3 Dateien (`command-graph.js`, `command-kanban.js`, `command-media.js`) | Strikte Einhaltung des ~150–180-Zeilen-Limits aus der Constitution | Eine monolithische `command-center.js` würde das Limit sprengen und wäre schwerer wartbar |
| JSON-RPC/SSE Adapter über `a2a-bus.mjs` | Ermöglicht künftige externe Agenten/Tools und Live-Inspektion im Command-Center | Reiner interner EventEmitter ohne Adapter erschwert spätere Erweiterungen von außen |
