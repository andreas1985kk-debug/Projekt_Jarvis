# Contract: Kanban-Zustandsmaschine, Verify-Gate & Windows-Worktree

**Module**: `kanban.mjs`, `worktree.mjs`, `handoff-packer.mjs`, `context-monitor.mjs`, `safety.mjs`

## 1. Erlaubte Zustandsübergänge (`KanbanCard.status`)

```text
ready ──(startCard)──────────────────────────────────────► in_progress
in_progress ──(ctx>=80% | 429 | budget | crash | drag)───► handoff
handoff ──(nextAgent + ACTIVE_HANDOFF.md)────────────────► in_progress
in_progress ──(agentDone)────────────────────────────────► verify
verify ──(fail && attempts < maxRetries[3])──────────────► in_progress
verify ──(fail && attempts >= maxRetries[3])─────────────► blocked
blocked ──(userHint | manualSwitch)──────────────────────► in_progress
verify ──(pass)──────────────────────────────────────────► merge_dry_run
merge_dry_run ──(conflict vs main)───────────────────────► in_progress
merge_dry_run ──(clean)──────────────────────────────────► review
review ──(userClickOrVoiceApprove)───────────────────────► done
```

## 2. Sicherheits- & Integritäts-Regeln (`safety.mjs`)

1. **Unveränderliche Verify-Regeln**: Jeder Schreibzugriff eines KI-Agenten auf `verify.commands` oder `verify.immutableByAgent` in `projects/board/*.json` liefert `BLOCK` (`safety.mjs`).
2. **Test-Manipulationsschutz**: Beim Übergang `merge_dry_run → review` vergleicht `safety.mjs` / `kanban.mjs` den Worktree-Diff gegen `baseCommit`. Geänderte Testdateien (`*.test.*`, `test/**`) werden in `verify.changedTestFiles` gesammelt und im Review-UI rot markiert.
3. **Human-Merge-Gate**: `review → done` akzeptiert ausschließlich ein verifiziertes Nutzer-Event (`user_click` im Command-Center oder bestätigtes Voice-Kommando); KI-Agenten dürfen niemals `done` auslösen.

## 3. Windows-Worktree-Lifecycle (`worktree.mjs`)

- **Setup**:
  - `git worktree add -b feat/<id>-<slug> ../jarvis-worktrees/<id> main`
  - Erzwingt gemeinsame Env-Pfade: `CARGO_TARGET_DIR=<shared-target>` (keine Multi-GB Rust-Duplikate).
  - Verlinkt `node_modules` über `pnpm`-Shared-Store oder NTFS-Junction (`mklink /J`) statt Vollduplikat.
  - Schreibt frische `REPO_MAP.md` in den Worktree.
- **Teardown (bei `done` oder Abbruch)**:
  1. Ermittelt und beendet aktiv alle laufenden Kindprozesse mit Arbeitsverzeichnis im Worktree-Pfad (gegen Windows File-Locks).
  2. Führt `git worktree remove --force <path>` mit bis zu 3 Retries (Backoff) aus.
  3. Führt abschließend `git worktree prune` aus.
