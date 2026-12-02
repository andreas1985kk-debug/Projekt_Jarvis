# Research & Baseline Audit: Jarvis Multi-Agent & Graph-World Plattform

**Datum**: 2026-12-01  
**Geprüfte Quellenbasis**:
- Fork-Basis: `%USERPROFILE%\.gemini\antigravity\scratch\jarvis` (`EricTechPro/jarvis`, Branch `main`, AGPL-3.0)
- Konzept-/Grafik-Referenz: `%USERPROFILE%\.gemini\antigravity\scratch\free-jarvis-v3-ultra` (`Max902507/FreeJarvis-V3-Ultra`, PolyForm Noncommercial 1.0.0)
- Masterplan: `jarvis-multiagent-plan.md` (v1.1, Q1–Q17)

---

## 1. System- & Toolchain-Audit (Windows 11)

| Komponente | Beobachteter Status | Konsequenz für Phase 1 |
| :--- | :--- | :--- |
| **Node.js** | `v26.14.0` (`%USERPROFILE%\.fnm\aliases\default\node.exe`) | Erfüllt `engines.node >= 22` aus `showcase/tauri/sidecar/package.json`. |
| **npm / pnpm / npx** | `npm.cmd`, `pnpm.cmd`, `npx.cmd` vorhanden; `.ps1`-Varianten durch PowerShell `ExecutionPolicy` blockiert (`UnauthorizedAccess`) | `worktree.mjs` und Setup-Skripte auf Windows dürfen **keine** `.ps1`-Shims ohne `-ExecutionPolicy Bypass` aufrufen, sondern nutzen `.cmd` oder direkte Node-Prozesse (`execFile`). |
| **Git** | `git version 2.56.1.windows.1` | Volle Git-Worktree-Unterstützung (`git worktree add/remove/prune`). `.githooks/commit-msg` über `git config core.hooksPath .githooks` aktivieren. |
| **Rust / Cargo / rustup** | **Nicht installiert / nicht im PATH** (`%USERPROFILE%\.cargo` fehlt) | Blocker für Tauri-Shell-Builds (`cargo build`, `cargo test` in `showcase/tauri/src-tauri` & `hands-win`). Muss vor Tauri-Verify-Commands in Phase 1 installiert oder in Phase-1-Verify temporär auf Node-Tests gescoped werden (`CARGO_TARGET_DIR` vorbereiten). |
| **Claude Code CLI** | Vorhanden (`%USERPROFILE%\.local\bin\claude.exe`) + SDK `@anthropic-ai/claude-agent-sdk` (`0.3.321`) in `package.json` | Prio-1-Agent (`claudecode.mjs`) sofort testbar nach `npm ci` und Auth. |
| **Codex CLI** | Nicht auf PATH / nicht in `fnm` global installiert | Optional für Phase-1-Multi-Provider-Tests nachinstallieren (`npm i -g @openai/codex`) oder über Fake-Harness (`test/fakecodex.mjs`) testen. |
| **Gemini / Ollama** | Gemini über `@google/genai` (`3.6.1`) im Sidecar vorhanden; `ollama.exe` lokal nicht unter Standardpfaden gefunden | Live-Voice/Gemini über SDK; Ollama für Prio-4/Privat-Weiche vor Phase-3/4-Tests installieren (`ollama pull qwen3-vl:8b` laut `local.mjs`). |
| **Sidecar `node_modules`** | Im Scratch-Klon noch nicht installiert (`False`) | In Phase 1 nach Fork/Klon `npm.cmd ci` (oder `pnpm.cmd`) einmalig ausführen; Worktrees verlinken `node_modules` via Shared-Store/NTFS-Junction. |
| **Spec Kit (`specify`)** | `specify-cli` `v1.4.6` (`%USERPROFILE%\.local\bin\specify.exe`) + aktiver `specify` MCP-Server | Projekt unter `.specify/` mit `--integration agy` initialisiert und über MCP verifiziert. |

---

## 2. Architektur- & Modularitäts-Analyse von `EricTechPro/jarvis`

### Bestehende Code-Struktur (verifiziert)
1. **Desktop Shell (`showcase/tauri/src-tauri/src/`)**:
   - Tauri `2.12.5` mit `main.rs`, `sidecar.rs`, `voice.rs`, `snapshot.rs`, `tap.rs`, `fullscreen.rs`, `linux.rs` plus Windows-Helper `hands-win` / `voice-win`.
   - Zweites Fenster (`command-center.html`) kann sauber in Tauri 2 ergänzt werden, ohne das schwebende Orb-Overlay (`desktop.html` / `agent-home.js`) zu verändern.
2. **Node.js Sidecar (`showcase/tauri/sidecar/`)**:
   - `sidekick.mjs` fungiert als schlanker Stdio-JSON-Koordinator (1 JSON-Objekt pro Zeile) und importiert kleine, klar getrennte ESM-Module.
   - **Bestehende Anknüpfungspunkte für Phase 1–4**:
     - `safety.mjs` (641 Zeilen): Reine Pfad-/Klick-Prüfungen (`SAFE`, `ASK`, `BLOCK`, `checkRead`, `checkWrite`, `checkMcpServer`, `checkMcpCall`, `redactArgs`, `READ_ONLY_REASON`), voll getestet in `test/safety.test.mjs`.
     - `agents.mjs` (606 Zeilen): Hintergrundagenten (`AGENT_TYPES`, `toolsFor`, `newsDesk`, `liveAgentsText`, `agentNews`) + `subagents.mjs` (88 Zeilen: `SUBAGENTS`, `activeCrew`, `MAX_AT_ONCE: 3`) + `jobs.mjs` (128 Zeilen: `addJob`, `updateJob`, `removeJob`, `MAX_JOBS: 30`).
     - `limits.mjs` (120 Zeilen): Bereits vorhandene Limit-/Cooldown-Logik (`COOLDOWN`, `limitFrom`, `createLimits`, `firstFree`, `untilWords`) für `limit`/`credit`/`busy`/`auth`/`missing`/`down`.
     - `store.mjs` (562 Zeilen): Atomares JSON (`writeJson`, `readJson`, `flushWrites`) + Kontextschätzung (`approxTokens`, `fitContext`).
     - `claudecode.mjs`, `codex.mjs`, `gemini.mjs`, `local.mjs`: Bereits gekapselte Engine-/Provider-Adapter (`ClaudeCodeAgent`, `resolveCodex`, `probeCodex`, `GeminiVoice`, `OLLAMA`, `connectLocal`, `syncLocal`).
     - `mcp.mjs` (288 Zeilen) & `secondbrain.mjs` (361 Zeilen): MCP-Client-Bridge inkl. `secrets.mjs` (`@jarvis-secret`) und Second-Brain-Pfaden (`_raw`, `_context`, `_research`, `projects`, `.agents`).
3. **Browser UI (`showcase/jarvis/`)**:
   - Modulare Einzelskripte (`core.js`, `host.js`, `agent-home.js`, `agent-panel.js`, `agent-cards.js`, `agent-tools.js`, `world.js`, `ink.js`, `ink3d.js`, `markdown.js`, `sidebar.js`, `voice-out.js`).

### Bewertung: Ist Jarvis sauber modular erweiterbar?
- **Ja — ausdrücklich durch zwei Schichten abgesichert**:
  1. **Codebase-Pattern**: `EricTechPro/jarvis` trennt bereits konsequent reine Logik (unit-testbar unter `test/*.test.mjs` mit Fakes wie `fakeagent.mjs`, `fakecodex.mjs`, `fakemcpserver.mjs`) von Prozess-/Tauri-Adaptern.
  2. **Masterplan-Erweiterung**: Durch Striktes Einhalten der **~150–180 Zeilen Kernlogik pro Datei**, des **In-Process A2A-Bus (`a2a-bus.mjs`)** mit `AgentCard`/`Task`-Registry und der **Konnektor-/Circuit-Breaker-Schnittstelle (`nlm-circuit.mjs` / Graph-Welt)** lassen sich künftige Agenten, MCP-Server, Sicherheitsregeln oder Command-Center-Widgets als eigenständige Plugins/Module ergänzen, ohne `sidekick.mjs` oder `livebrain.mjs` umzuschreiben.

---

## 3. Technische Grundsatzentscheidungen (Phase 0 Resolution)

- **Decision 1 — Fork-Strategie**: In Phase 1 wird `EricTechPro/jarvis` sauber in diesen Workspace übernommen/geforkt (`git config core.hooksPath .githooks`), statt parallel ein zweites Grundgerüst aufzubauen.
  - *Rationale*: Bewahrt das komplette Tauri-2-Overlay, `hands-win`/`voice-win`, `safety.mjs` und bestehende 95+ Testdateien unter `sidecar/test/`.
  - *Alternatives*: Grüner Neubau verworfen (zu hohes Risiko bei Windows-Overlay, Hotkeys, Audio-Pipeline).
- **Decision 2 — In-Process A2A-Bus vor verteiltem Daemon**: `a2a-bus.mjs` startet als In-Process-Event-Bus mit striktem `AgentCard`-/`Task`-Schema und dünnem `localhost` JSON-RPC/SSE-Adapter.
  - *Rationale*: Keine IPC-Latenz, einfacher Determinismus in Tests, trotzdem extern inspizierbar/erweiterbar.
- **Decision 3 — Zweistufiger Handoff + Null-Token-Repo-Map**: `repo-map.mjs` indexiert Exporte/Zeilen/Imports ohne LLM-Aufruf nach `REPO_MAP.md`; `handoff-packer.mjs` sichert Checkpoints und besitzt einen deterministischen Git-/Log-Fallback für Abstürze/429.
  - *Rationale*: Ein abgestürzter oder im Limit steckender Agent kann keine Zusammenfassung mehr generieren.
- **Decision 4 — Windows-Worktree-Härtung**: Zentrale `CARGO_TARGET_DIR`, NTFS-Junction / Shared-Store für `node_modules`, aktives Beenden worktree-bezogener Kindprozesse vor `git worktree remove`, und `.cmd`/Node-Aufrufe statt `.ps1`.
  - *Rationale*: Vermeidet Gigabyte-Duplikate und klassische Windows-File-Lock-Fehler (`EPERM`/`EBUSY`).
