---
description: "Abhängigkeitsgeordneter Spec-Kit-Taskplan für die Jarvis Multi-Agent & Graph-World Plattform"
---

# Tasks: Jarvis Multi-Agent & Graph-World Plattform

**Input**: Design-Dokumente aus `specs/001-jarvis-multiagent-platform/`  
**Prerequisites**: `plan.md`, `spec.md`, `research.md`, `data-model.md`, `contracts/`, `quickstart.md`

**Tests**: Verpflichtend gemäß Constitution III (`Test-First, Verify-Gate & Manipulationsschutz`); jede neue Logik erhält isolierte Unit-/Integrations-Tests unter `showcase/tauri/sidecar/test/`.

**Organization**: Gruppiert nach User Stories (`US1`–`US5`) aus `spec.md`, sodass `US1` (Phase 1 MVP) eigenständig funktioniert und danach für das eigene Dogfooding der Phasen 2–4 bereitsteht.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Parallel ausführbar (unabhängige Dateien, keine offenen Abhängigkeiten)
- **[Story]**: Zugeordnete User Story (`US1`, `US2`, `US3`, `US4`, `US5`)
- Alle Aufgaben enthalten konkrete Zielpfade im künftigen Jarvis-Fork.

---

## Phase 1: Setup & Toolchain-Prerequisites (ab explizitem Phase-1-Go)

**Purpose**: Fork-Basis übernehmen, fehlende Windows-Toolchains nachziehen, Hooks & Basis-Tests grün prüfen.

- [X] T001 Fork/Klon von `EricTechPro/jarvis` (Basis `%USERPROFILE%\.gemini\antigravity\scratch\jarvis`) in den Projekt-Workspace übernehmen und `.githooks` aktivieren (`git config core.hooksPath .githooks`)
- [X] T002 Rust/Cargo Toolchain (`rustup`) für Tauri 2 unter Windows installieren und gemeinsames `CARGO_TARGET_DIR` konfigurieren (`cargo 1.100.1`, `rustc 1.100.1` & Visual Studio 2022 Build Tools `17.14.45` / MSVC `14.44.35207` verifiziert)
- [X] T003 [P] Sidecar-Abhängigkeiten über `npm.cmd ci` in `showcase/tauri/sidecar/package.json` installieren und Basis-Suite via `node showcase/tauri/sidecar/test/run.mjs` grün prüfen
- [ ] T004 [P] Optional fehlende lokale Agenten-CLIs (`@openai/codex` via `npm.cmd i -g @openai/codex`) einrichten (`claude.exe 2.1.333` & `ollama.exe 0.40.19` inkl. `huihui_ai/qwen3.5-abliterated:9b` sowie Parakeet STT unter `%LOCALAPPDATA%\Jarvis\models` sind bereit; `codex` fehlt noch)
- [X] T005 [P] Board-Verzeichnis `projects/board/` und `REPO_MAP.md`-Platzhalter im Repository-Root anlegen

---

## Phase 2: Foundational (Basis-Schutz & Infrastruktur — blockiert alle Stories)

**Purpose**: Kern-Sicherheits- und Indexierungsbausteine, auf denen Worktrees, Kanban und Bus aufbauen.

**⚠️ CRITICAL**: Keine User-Story-Implementierung startet vor Abschluss dieser Phase.

- [X] T006 [P] Unit-Tests für `verify.commands`-Schreibschutz und Test-Diff-Erkennung in `showcase/tauri/sidecar/test/safety.test.mjs` ergänzen
- [X] T007 [P] Unit-Tests für Null-Token-Indexer (`RepoMapIndex`) in `showcase/tauri/sidecar/test/repo-map.test.mjs` schreiben
- [X] T008 `showcase/tauri/sidecar/safety.mjs` härten: Schreibsperre (`BLOCK`) für KI-Agenten auf `KanbanCard.verify.commands` und `KanbanCard.verify.immutableByAgent` (`data-model.md`) sowie Erkennung geänderter Testdateien (`KanbanCard.verify.changedTestFiles`)
- [X] T009 [P] Null-Token-Repo-Indexer in `showcase/tauri/sidecar/repo-map.mjs` (~150–180 Zeilen) implementieren (`RepoMapIndex` für JS/MJS/TS/Rust/Python -> `REPO_MAP.md`)

**Checkpoint**: `safety.mjs`-Schutz und `REPO_MAP.md`-Scan laufen isoliert und grün unter `node test/run.mjs`.

---

## Phase 3: User Story 1 - Autonome Kanban-Staffelübergabe mit Worktree-Isolation & Verify-Gate (Priority: P1) 🎯 MVP

**Goal**: Reale Kanban-Karten durchlaufen isolierte Windows-Worktrees, 3-Signal-Kontext-Überwachung, zweistufige/deterministische Handoffs (`Claude Code → Codex → Gemini → Ollama`), Verify-Gate (`maxRetries: 3` → `blocked`), `MergeDryRun` und manuelle Merge-Freigabe.

**Independent Test**: End-to-End-Lauf einer Karte `TASK-001` inklusive simuliertem Crash-Handoff von Agent 1 auf Agent 2 im selben Worktree sowie 3-Retry-`Blocked`-Test und `MergeDryRun`-Konfliktprobe.

### Tests for User Story 1 ⚠️

> **NOTE: Zuerst schreiben und rot sehen (TDD), dann implementieren**

- [X] T010 [P] [US1] Tests für Windows-Worktree-Lifecycle (`CARGO_TARGET_DIR`, Junctions, Process-Kill-Teardown, `MergeDryRun`) in `showcase/tauri/sidecar/test/worktree.test.mjs` schreiben
- [X] T011 [P] [US1] Tests für 3-Signal-Kontext-Monitor & Cooldowns in `showcase/tauri/sidecar/test/context-monitor.test.mjs` schreiben
- [X] T012 [P] [US1] Tests für Checkpoints & deterministischen Notfall-Handoff (`HandoffPacket`) in `showcase/tauri/sidecar/test/handoff-packer.test.mjs` schreiben
- [X] T013 [P] [US1] Tests für Kanban-Zustandsmaschine (`KanbanCard.status`, `maxRetries: 3`, `blocked`, `review → done` Gate) in `showcase/tauri/sidecar/test/kanban.test.mjs` schreiben
- [X] T014 [P] [US1] Contract- & Integrationstests für A2A-Bus (`AgentCard`, `A2ATask`, JSON-RPC/SSE) in `showcase/tauri/sidecar/test/a2a-bus.test.mjs` schreiben

### Implementation for User Story 1

- [X] T015 [P] [US1] Windows-gehärteten Git-Worktree-Manager in `showcase/tauri/sidecar/worktree.mjs` (~160 Zeilen) implementieren (isolierter Worktree, `CARGO_TARGET_DIR`, NTFS-Junction/`pnpm`-Store, Kindprozess-Kill-Teardown + `git worktree prune`, `MergeDryRun` gegen `main`)
- [X] T016 [P] [US1] 3-Signal-Kontext- & Limit-Monitor in `showcase/tauri/sidecar/context-monitor.mjs` (~150 Zeilen) implementieren (kombiniert CLI/API-Token-Events, Heuristik mit `store.mjs` `approxTokens`/`fitContext`, und `limits.mjs` `429`/Cooldowns -> `A2ATask.contextSignals` in `data-model.md`)
- [X] T017 [P] [US1] Zweistufigen Handoff-Packer in `showcase/tauri/sidecar/handoff-packer.mjs` (~160 Zeilen) implementieren (`HandoffPacket.mode`, `reason`, `contextPct`, `entryPoint`, `gitSnapshot` aus `data-model.md`, Sync nach `ACTIVE_HANDOFF.md`, `CLAUDE.md`, `AGENTS.md`)
- [X] T018 [US1] In-Process A2A-Bus & dünnen `localhost` JSON-RPC/SSE Adapter in `showcase/tauri/sidecar/a2a-bus.mjs` (~170 Zeilen) nach `contracts/a2a-bus-contract.md` implementieren (`AgentCard` & `A2ATask` aus `data-model.md`, Standard-Kette `Claude → Codex → Gemini → Ollama`)
- [X] T019 [US1] Kanban-Engine & Zustandsmaschine in `showcase/tauri/sidecar/kanban.mjs` (~180 Zeilen) implementieren (`KanbanCard.id`, `title`, `status`, `assignedChain`, `worktree`, `scope`, `verify` aus `data-model.md` und `contracts/kanban-state-machine.md`; ruft `worktree.mjs`, `repo-map.mjs`, `handoff-packer.mjs`, `a2a-bus.mjs`)
- [X] T020 [US1] Dünne Provider-Bus-Adapter an `showcase/tauri/sidecar/claudecode.mjs`, `showcase/tauri/sidecar/codex.mjs`, `showcase/tauri/sidecar/gemini.mjs`, `showcase/tauri/sidecar/local.mjs` andocken und Minimal-Board-Steuerung in `showcase/tauri/sidecar/sidekick.mjs` einhängen
- [X] T021 [US1] Reale Dogfooding-Probe mit Karte `projects/board/TASK-001.json` (Staffelübergabe Claude → Codex/Gemini inkl. deterministischem Crash-Handoff-Test) gemäß `quickstart.md` ausführen

**Checkpoint**: User Story 1 (Phase 1 MVP) läuft eigenständig; das Team/die Kette kann ab hier Phase 2–4 im Dogfooding mitentwickeln.

---

## Phase 4: User Story 2 - Modulare Erweiterbarkeit für neue Agenten, Konnektoren & Regeln (Priority: P2)

**Goal**: Deklarative Registry-Endpunkte und ein automatischer Zeilenlimit-/Vertrags-Check stellen sicher, dass neue Agenten, Konnektoren und Regeln ohne Umbau bestehender Kerndateien einsteckbar bleiben.

**Independent Test**: Ein fiktiver Test-Agent und ein Test-Konnektor werden zur Laufzeit über die Registry registriert und durchlaufen den Bus ohne Änderung an `kanban.mjs` oder `sidekick.mjs`.

- [X] T022 [P] [US2] Registry- & Plugin-Erweiterungstests (dynamisches Hinzufügen einer `AgentCard` und eines `ConnectorNode`) in `showcase/tauri/sidecar/test/extensibility.test.mjs` schreiben
- [X] T023 [P] [US2] Deklarative Agent-Registry und Provider-Manifest-Loader in `showcase/tauri/sidecar/a2a-bus.mjs` absichern (`AgentCard.id`, `capabilities`, `localOnly`, `costPer1kEur` aus `data-model.md`)
- [X] T024 [US2] Automatischen Modul-Umfangs-Check (~180 Zeilen Kernlogik-Warnung für neue Sidecar-/UI-Module) als Prüfschritt in `showcase/tauri/sidecar/test/run.mjs` integrieren

**Checkpoint**: Erweiterbarkeit per `AgentCard` & `ConnectorNode` ist automatisiert getestet.

---

## Phase 5: User Story 3 - Dediziertes Command-Center mit Graph-Welt & Drag-&-Drop-Kanban (Priority: P2)

**Goal**: Zweites Tauri-2-Fenster mit radialer Graph-Welt (1-Klick AN/AUS, Health-Ampel, Knoten-Inspektor), Drag-&-Drop-Kanban inkl. `Blocked`-Eskalation & rot markierten Test-Diffs sowie Medien-Player-Slot.

**Independent Test**: Command-Center öffnet parallel zum schwebenden Orb, empfängt Bus-SSE-Events live, schaltet Knoten per 1-Klick um und löst manuellen Handoff sowie Review-Merge-Freigabe aus.

- [X] T025 [P] [US3] Tauri-Fensterdefinition & IPC-Befehle für das Command-Center in `showcase/tauri/src-tauri/src/main.rs` und `showcase/tauri/src-tauri/src/sidecar.rs` ergänzen (Orb-Overlay unverändert lassen)
- [X] T026 [P] [US3] Command-Center-Grundgerüst (Layout, Slots für Graph-Welt, Kanban & Medien-Player) in `showcase/jarvis/command-center.html` erstellen
- [X] T027 [P] [US3] Radiale Graph-Welt (Knoten-Rendering, 1-Klick-Toggle, Grün/Gelb/Rot/Grau-Ampel, Live-Traffic-Highlight, Inspektor-Panel nach `ConnectorNode` in `data-model.md`) in `showcase/jarvis/command-graph.js` (~170 Zeilen) implementieren
- [X] T028 [US3] Drag-&-Drop-Kanban-Board (Spalten, `Blocked`-Eskalationsbanner, Diff-Viewer mit Rot-Markierung für `KanbanCard.verify.changedTestFiles`, Klick-Freigabe für `review → done`) in `showcase/jarvis/command-kanban.js` (~175 Zeilen) implementieren
- [X] T029 [P] [US3] UI-State- & Bus-Bridge-Tests für Graph-Knoten & Kanban-Events in `showcase/tauri/sidecar/test/command-center.test.mjs` ergänzen

**Checkpoint**: Command-Center & Graph-Welt steuern Karten und Agenten live neben dem Orb.

---

## Phase 6: User Story 4 - Entkoppelte NotebookLM- & Google-Drive-Bridge mit Second-Brain-Ablage (Priority: P3)

**Goal**: OAuth-Google-Drive-MCP-Preset + NotebookLM-Session-Bridge mit Circuit-Breaker (`nlm-circuit.mjs`), lokaler Ablage in `_research/<datum>-<thema>/` und Audio-/Video-Wiedergabe im Command-Center.

**Independent Test**: NotebookLM-Lauf speichert Notiz + Audio/Video lokal ab; ein simulierter Cookie-/DOM-Fehler öffnet den Circuit-Breaker innerhalb `< 5 s` auf Gelb/Rot mit Fallback auf `_context/` und Web-Suche.

- [X] T030 [P] [US4] Circuit-Breaker- & Fallback-Tests (Cookie-Ablauf, Timeout, Half-Open-Recovery) in `showcase/tauri/sidecar/test/nlm-circuit.test.mjs` schreiben
- [X] T031 [US4] NotebookLM-Bridge-Wrapper & Circuit-Breaker in `showcase/tauri/sidecar/nlm-circuit.mjs` (~165 Zeilen) nach `contracts/connector-circuit-contract.md` implementieren (`ConnectorNode.health`, `circuitState`, Fallback auf `secondbrain.mjs` + Web-Suche)
- [X] T032 [P] [US4] OAuth-Google-Drive-MCP-Preset & Ablage-Pipeline nach `_research/<datum>-<thema>/` über `showcase/tauri/sidecar/mcp.mjs` und `showcase/tauri/sidecar/secondbrain.mjs` verdrahten (Secret-Marks über `secrets.mjs`)
- [X] T033 [P] [US4] Medien-Player-Modul für generierte Audio-/Video-Overviews in `showcase/jarvis/command-media.js` (~140 Zeilen) implementieren und in `showcase/jarvis/command-center.html` einbinden

**Checkpoint**: NotebookLM- und Drive-Workflows laufen entkoppelt mit lokaler Second-Brain-Ablage und Medienwiedergabe.

---

## Phase 7: User Story 5 - Duale Privat-Weiche (Text & Screen) und Euro-Budget-Wächter (Priority: P4)

**Goal**: Automatische lokale Umleitung sensibler Texte (`privacy-router.mjs`), schwarzer Platzhalter-Frame bei Blacklist-Fenstern ohne Audio-Unterbrechung (`privacy-screen.mjs`) und Euro-Monatsbudget mit Soft-Cap auf Ollama (`budget.mjs`).

**Independent Test**: PII/Key-Prompt landet lokal; Blacklist-Fenster triggert schwarzen Frame bei aktivem Audio; Budget-Überschreitung lenkt nur Background-Karten auf Ollama um.

- [X] T034 [P] [US5] Unit-Tests für PII-/Key-/Finanz-Erkennung in `showcase/tauri/sidecar/test/privacy-router.test.mjs` schreiben
- [X] T035 [P] [US5] Unit-Tests für Windows-Fenstertitel-/Prozess-Blacklist & Black-Frame-Maskierung in `showcase/tauri/sidecar/test/privacy-screen.test.mjs` schreiben
- [X] T036 [P] [US5] Unit-Tests für Euro-Kostenberechnung, Monats-Reset und Live-Voice-Schutz in `showcase/tauri/sidecar/test/budget.test.mjs` schreiben
- [X] T037 [P] [US5] Text-Privat-Weiche (`PrivacyPolicy.textPatterns` → `localOnly`-Agent) in `showcase/tauri/sidecar/privacy-router.mjs` (~150 Zeilen) implementieren
- [X] T038 [P] [US5] Vision-Privat-Weiche (`PrivacyPolicy.windowBlacklist` → `placeholderMode: "black_frame"` über `frontNow`/`take_screenshot` & `hands-win`) in `showcase/tauri/sidecar/privacy-screen.mjs` (~150 Zeilen) implementieren
- [X] T039 [US5] Euro-Budget-Wächter (`BudgetLedger` in `data-model.md`, Soft-Cap auf Ollama ohne Voice-Abbruch) in `showcase/tauri/sidecar/budget.mjs` (~160 Zeilen) implementieren und in `sidekick.mjs` / `a2a-bus.mjs` einhängen

**Checkpoint**: Privat-Weiche (Text + Screen) und Euro-Budget-Wächter schützen Daten und Kosten im Dauerbetrieb.

---

## Phase 8: Polish & Regression Suite

**Purpose**: Übergreifende Absicherung, Builds, Dokumentation & Abnahme gegen `quickstart.md`.

- [X] T040 [P] End-to-End-Regressionstests für Safety-Locks, Handoff-Recovery, Windows-Worktree-Cleanup und MCP-Circuit-Breaker in `showcase/tauri/sidecar/test/regress-multiagent.test.mjs` ergänzen
- [X] T041 Gesamte Sidecar-Testsuite (`node showcase/tauri/sidecar/test/run.mjs`) grün ausführen (`120/120` Testsuiten inkl. `16`-Modul-Audit `0` Warnungen bestanden; Sidecar-Bundle `dist/` über `./showcase/tauri/build.sh dev`)
- [X] T042 Rust- & Windows-Helper-Checks (`cargo test` in `showcase/tauri/src-tauri`, `voice-win` und `hands-win`) sowie `./build.sh dev` verifizieren (`hands-win`: `1 passed`; `voice-win`: `29 passed`; `src-tauri`: `23 passed`; `./build.sh dev` Exit `0` -> `jarvis.exe`, `jarvis-voice`, `jarvis-hands`, `jarvis-node` gebaut)
- [X] T043 Vollständigen Validierungslauf gemäß `specs/001-jarvis-multiagent-platform/quickstart.md` durchführen (`npm run docs:sync` + Sidecar/UI-Checks) und `REPO_MAP.md` + `docs/JARVIS_SYSTEM_DOKUMENTATION.html` aktualisieren (`254` Quelldateien, `57780` Zeilen indexiert)

---

## Dependencies & Execution Order

### Phase Dependencies

- **Phase 1 (Setup)**: Startet erst nach explizitem Go für Phase 1 (`Q11`); blockiert alles Weitere.
- **Phase 2 (Foundational)**: Hängt von Phase 1 ab (`safety.mjs`, `repo-map.mjs`); **BLOCKIERT** US1–US5.
- **Phase 3 (US1 — P1 MVP)**: Hängt von Phase 2 ab; liefert funktionsfähige Multi-KI-Staffelübergabe für Dogfooding.
- **Phase 4 (US2 — P2 Modularität)** & **Phase 5 (US3 — P2 Command-Center)**: Hängen von US1-Bus/Kanban-Schnittstellen ab, können untereinander weitgehend parallelisiert werden.
- **Phase 6 (US4 — P3 NotebookLM & Drive)**: Hängt von Bus/Graph-Knoten-Vertrag (US1/US3) ab.
- **Phase 7 (US5 — P4 Privat-Weiche & Budget)**: Hängt von Bus/Provider-Routing (US1) ab; einzelne Module (`privacy-router`, `privacy-screen`, `budget`) sind intern parallelisierbar.
- **Phase 8 (Polish)**: Hängt vom Abschluss aller gewünschten User Stories ab.

### Parallel Opportunities

- Innerhalb von Phase 2: `T006`, `T007`, `T009` können parallel laufen.
- Innerhalb von US1: Alle Test-Tasks `T010`–`T014` parallel; danach `T015` (`worktree.mjs`), `T016` (`context-monitor.mjs`) und `T017` (`handoff-packer.mjs`) parallel vor Integration in `T018`/`T019`.
- Innerhalb von US3: `T025` (Rust), `T026` (HTML) und `T027` (Graph-JS) parallel.
- Innerhalb von US5: `T034`–`T036` sowie `T037` (`privacy-router.mjs`) und `T038` (`privacy-screen.mjs`) parallel.

---

## Implementation Strategy

### MVP First (Phase 1–3 = US1)

1. Phase 1 (Fork + Toolchain) + Phase 2 (`safety.mjs` + `repo-map.mjs`) abschließen.
2. Phase 3 (`US1`: `worktree.mjs`, `context-monitor.mjs`, `handoff-packer.mjs`, `a2a-bus.mjs`, `kanban.mjs`) umsetzen.
3. **STOPP & VALIDIEREN**: Reale Karte `TASK-001` durch **Claude Code → Codex/Gemini** inklusive deterministischem Crash-Handoff und `MergeDryRun` testen.
4. Erst danach Phase 4–7 mit Hilfe der eigenen Multi-KI-Staffelübergabe umsetzen.
