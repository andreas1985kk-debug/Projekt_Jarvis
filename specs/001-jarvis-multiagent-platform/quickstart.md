# Quickstart & Validierungs-Guide: Jarvis Multi-Agent Plattform

**Hinweis gemäß Q11**: Dieser Guide beschreibt die Prüf- und Startschritte **ab explizitem Go für Phase 1**. Vorher werden keine Produktivdateien erzeugt.

---

## 1. Voraussetzungen auf Windows 11 prüfen / vervollständigen

1. **Node & Git** (bereits verifiziert):
   - `node -v` → `v26.14.0` (`>= 22` erfüllt)
   - `git --version` → `2.56.1.windows.1`
   - Hinweis: Paketmanager immer über `.cmd` (`npm.cmd`, `pnpm.cmd`) statt `.ps1` aufrufen, da PowerShell `ExecutionPolicy` `.ps1`-Shims blockiert.
2. **Fehlende Werkzeuge für vollständige Phase-1..4-Checks nachrüsten**:
   - **Rust / Cargo** (für `showcase/tauri/src-tauri` & `hands-win`): `rustup` installieren, sodass `cargo --version` verfügbar ist; zentrales `CARGO_TARGET_DIR` (z. B. `<Laufwerk>\.cargo-target`) setzen.
   - **Claude Code CLI**: bereits unter `%USERPROFILE%\.local\bin\claude.exe` vorhanden (Anmeldung prüfen).
   - **Optional für reale Multi-KI-Läufe**: Codex CLI (`npm.cmd i -g @openai/codex` + `codex login`), Ollama + Vision-/Code-Modell (`ollama pull qwen3-vl:8b` für Phase 4).

---

## 2. Phase-1-Setup (nach explizitem Go)

```powershell
# 1. Fork-Basis übernehmen & Hooks aktivieren
git config core.hooksPath .githooks

# 2. Sidecar-Abhängigkeiten einmalig über npm.cmd installieren
Push-Location showcase\tauri\sidecar
npm.cmd ci
node test\run.mjs
Pop-Location
```

---

## 3. Validierungs-Szenarien (End-to-End Checkpoints)

- **Checkpoint P1 (Phase 1 MVP — Staffelübergabe & Crash-Handoff)**:
  1. Test-Karte `TASK-001` mit `assignedChain: ["claude", "codex", "gemini", "ollama"]` und `verify.commands: ["node test/run.mjs"]` anlegen.
  2. Worktree + `REPO_MAP.md` erzeugen; Junction für `node_modules` prüfen (kein Duplikat-Copy).
  3. Simulierte Kontext-Überschreitung (`>= 80 %`) oder Crash auslösen → prüfen, dass `handoff-packer.mjs` ein vollständiges `ACTIVE_HANDOFF.md` (`mode: "emergency_deterministic"`, `entryPoint` mit Datei/Symbol/Zeile) schreibt und `a2a-bus.mjs` an Agent 2 übergibt.
  4. Manipulationsschutz prüfen: Agent-Schreibversuch auf `verify.commands` wird durch `safety.mjs` mit `BLOCK` abgelehnt; 3 fehlgeschlagene Verify-Läufe schieben Karte zwingend nach `blocked`.
  5. Grüner Verify-Lauf → `MergeDryRun` gegen `main` → `review` → manuelle Freigabe → `done` + verifizierter Worktree-Teardown (`git worktree list` sauber).

- **Checkpoint P2 (Phase 2 — Command-Center & Graph-Welt)**:
  - Zweites Tauri-Fenster (`command-center.html`) parallel zum Orb öffnen, Knoten per 1-Klick umschalten, Karte per Drag & Drop in `Handoff` ziehen und rot markierte Test-Diffs prüfen.

- **Checkpoint P3 (Phase 3 — NotebookLM & Drive Circuit-Breaker)**:
  - NotebookLM-Session-Fehler simulieren → Knoten wechselt in `< 5 s` auf Gelb/Rot, Fallback auf `_context/` + Web-Suche greift ohne Sidecar-Hänger; gültiger Lauf speichert unter `_research/<datum>-<thema>/`.

- **Checkpoint P4 (Phase 4 — Privat-Weiche & Euro-Budget)**:
  - Prompt mit API-Key → lokale Umleitung über `privacy-router.mjs`.
  - Fenster auf Blacklist fokussieren → `privacy-screen.mjs` sendet schwarzen Platzhalter-Frame bei laufendem Audio.
  - Monatsbudget überschreiten → Background-Kanban-Karte schaltet auf `ollama`, laufender Live-Voice-Stream läuft bis Turn-Ende durch.
