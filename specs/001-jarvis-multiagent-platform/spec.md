# Feature Specification: Jarvis Multi-Agent & Graph-World Plattform

**Feature Branch**: `001-jarvis-multiagent-platform`

**Created**: 2026-12-01

**Status**: Draft

**Input**: Konsolidierter Masterplan v1.1 (`jarvis-multiagent-plan.md`, Entscheidungen Q1–Q17, Phasen 1–4)

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Autonome Kanban-Staffelübergabe mit Worktree-Isolation & Verify-Gate (Priority: P1) 🎯 MVP

Als Entwickler und Jarvis-Nutzer möchte ich Aufgaben als lokale, Git-versionierte Kanban-Karten anlegen, sodass KI-Agenten in einer definierten Übergabekette (`Claude Code → Codex → Gemini → Ollama lokal`) jeweils isoliert in einem eigenen Arbeitsbereich (Git-Worktree) daran arbeiten, ab 80 % Kontext-Auslastung, Limit/429 oder Absturz nahtlos und ohne Token-Verlust an den nächsten Agenten übergeben und abgeschlossene Änderungen erst nach automatischer Test- und Build-Prüfung (`Verify-Gate`) sowie meiner finalen Klick- oder Sprach-Freigabe in `main` zusammenführen.

**Why this priority**: Dies ist das produktive Kernstück (Phase 1), das sofortiges Dogfooding ermöglicht: Sobald eine Aufgabe durch die Multi-KI-Staffelübergabe stabil durchläuft, kann diese Kette alle weiteren Phasen (Command-Center, Bridges, Privat-Weiche) selbst mitentwickeln.

**Independent Test**: Eine reale Kanban-Karte wird angelegt, startet in einem isolierten Arbeitsbereich mit Prio-1-Agent, wird bei simuliertem 80-%-Kontext oder Prozess-Abbruch über einen deterministischen Notfall-Handoff nahtlos an Prio-2-Agent übergeben, durchläuft maximal 3 Verify-Versuche und wechselt nach trockenem Merge-Check gegen `main` erst nach expliziter Nutzer-Freigabe auf `Done`.

**Acceptance Scenarios**:

1. **Given** eine Karte im Status `Ready` mit definierter Agent-Kette und Zielkriterien, **When** die Bearbeitung startet, **Then** wird ein isolierter Arbeitsbereich (Worktree) samt aktueller Projektkarte (`REPO_MAP`) und Übergabedatei angelegt und Agent 1 erhält genau Ziel, Scope, gesperrte Dateien (`doNotTouch`) und gültige Einstiegspunkte.
2. **Given** ein aktiver Agent erreicht mindestens 80 % Kontext-Auslastung, ein Rate-/Quota-Limit (`429`) oder stürzt ab, **When** der Kontext-Wächter oder Crash-Handler auslöst, **Then** sichert ein zweistufiger Handoff den bisherigen Zustand (kontinuierlicher Checkpoint oder deterministisches Diff-/Log-Paket ohne zusätzlichen KI-Token-Verbrauch) und übergibt die Karte im selben Arbeitsbereich an den nächsten Agenten der Kette.
3. **Given** ein Agent meldet eine Karte als fertig, **When** das Verify-Gate prüft, **Then** bleiben die hinterlegten `verify.commands` für Agenten unveränderlich, etwaige Änderungen an bestehenden Testdateien werden im Review markiert, und nach drei fehlgeschlagenen Versuchen wechselt die Karte automatisch nach `Blocked` (mit Eskalation an den Nutzer) statt endlos zu wiederholen.
4. **Given** alle Verify-Prüfungen sind grün, **When** die Konfliktprüfung gegen `main` sauber durchläuft, **Then** wechselt die Karte nach `Review` und wird erst nach Klick- oder Sprach-Freigabe in `main` integriert und inklusive Prozess-Beendigung sauber abgebaut.

---

### User Story 2 - Modulare Erweiterbarkeit für neue Agenten, Konnektoren & Regeln (Priority: P2)

Als Entwickler und langfristiger Systembesitzer möchte ich, dass alle neuen Komponenten von Jarvis konsequent als kleine, entkoppelte Module mit stabilen Registries und einheitlichen Schnittstellen gebaut werden, sodass ich später neue KI-Provider, MCP-Dienste, Sicherheitsregeln oder UI-Ansichten als eigenständige Bausteine andocken kann, ohne bestehende Kernmodule umzubauen.

**Why this priority**: Erweiterbarkeit ist das zentrale Architektur-Versprechen für ein langlebiges Multi-Agenten-System und verhindert, dass schnelle Erweiterungen in Phase 2–4 zu einem fragilen Monolithen führen.

**Independent Test**: Ein neuer Beispiel-Agent oder ein neuer Konnektor lässt sich allein über eine deklarative Registrierung am A2A-Bus bzw. Knoten-Vertrag anbinden, ohne dass bestehende Orchestrierungs-, Voice- oder Kanban-Dateien angepasst werden müssen.

**Acceptance Scenarios**:

1. **Given** ein bestehendes Jarvis-System mit laufender Standard-Kette, **When** ein neuer Hintergrund-Agent über das standardisierte `AgentCard`-/`Task`-Schema registriert wird, **Then** kann er pro Karte in `assignedChain` ausgewählt und vom Bus ohne Eingriff in die Kanban-Zustandsmaschine ausgeführt werden.
2. **Given** ein neuer Konnektor oder MCP-Dienst, **When** dieser das einheitliche Knoten- und Circuit-Breaker-Interface implementiert, **Then** erscheint er automatisch als steuerbarer Knoten mit Ampel-Status in der Graph-Welt.
3. **Given** ein Modul wächst bei einer Änderung über das vereinbarte Umfangslimit (~150–180 Zeilen Kernlogik), **When** die Qualitätssicherung prüft, **Then** wird reine Logik sauber von I/O-Adaptern in ein eigenes Teilmodul ausgelagert.

---

### User Story 3 - Dediziertes Command-Center mit Graph-Welt & Drag-&-Drop-Kanban (Priority: P2)

Als Nutzer möchte ich neben dem schwebenden Jarvis-Orb ein dediziertes Command-Center-Fenster öffnen können, das alle verbundenen Dienste, Speicher und KI-Agenten als interaktive radiale Graph-Welt (mit 1-Klick-An/Aus und Ampel-Status) sowie das vollständige Kanban-Board mit Diff-Review und Medien-Player bereitstellt.

**Why this priority**: Der schwebende Orb bleibt für schnelle Spracheingabe und Bildschirm-Zeigen schlank; komplexe Projektsteuerung, Agent-Steuerung und Code-Reviews brauchen eine übersichtliche Steuerzentrale (Phase 2).

**Independent Test**: Das Command-Center-Fenster öffnet unabhängig vom Orb, zeigt alle Knoten mit Echtzeit-Health-Ampel, schaltet einen Agenten oder Konnektor per Einzelklick um, erlaubt manuelles Verschieben einer Karte (Drag & Drop → Handoff) und stellt Test-Diffs sowie `Blocked`-Eskalationen sichtbar dar.

**Acceptance Scenarios**:

1. **Given** das laufende Jarvis-System mit schwebendem Orb, **When** der Nutzer das Command-Center öffnet, **Then** bleibt der Orb vollständig bedienbar, während das zweite Fenster die Graph-Welt und das Kanban-Board anzeigt.
2. **Given** ein Knoten in der Graph-Welt (z. B. ein KI-Agent oder Konnektor), **When** der Nutzer auf den 1-Klick-Schalter klickt, **Then** wird der Dienst sofort im laufenden Betrieb aktiviert oder deaktiviert und der Knoten-Inspektor zeigt Kontext-Signale, Euro-Verbrauch und Schnellaktionen.
3. **Given** eine Karte im Status `Review` mit geänderten Testdateien, **When** der Nutzer die Diff-Ansicht öffnet, **Then** werden geänderte Testdateien deutlich rot hervorgehoben und ein Freigabe-Klick startet den finalen Merge.

---

### User Story 4 - Entkoppelte NotebookLM- & Google-Drive-Bridge mit Second-Brain-Ablage (Priority: P3)

Als Nutzer möchte ich per Sprache oder Klick Quellen und Google-Drive-Dokumente an NotebookLM übergeben, Audio- und Video-Overviews erzeugen, automatisch lokal im Second Brain ablegen und direkt im Command-Center abspielen — ohne dass abgelaufene Sessions oder Web-Fehler jemals den Rest von Jarvis blockieren.

**Why this priority**: Tiefenrecherche und multimediale Overviews sind ein starker Produktivitätshebel (Phase 3), hängen aber funktional hinter der stabilen Multi-Agent-Basis und der Steuerzentrale.

**Independent Test**: Eine Recherche-Anfrage erzeugt bei gültiger Session Zusammenfassung und Audio-/Video-Datei im Ordner `_research/<datum>-<thema>/` und macht sie im Command-Center abspielbar; bei simuliertem Cookie-/DOM-Fehler schaltet der Circuit-Breaker den Graph-Knoten auf Gelb/Rot und weicht automatisch auf Second Brain und Web-Suche aus.

**Acceptance Scenarios**:

1. **Given** eine aktive NotebookLM-Bridge-Session und ein Rechercheauftrag, **When** Quellen eingespeist und ein Audio- oder Video-Overview angefordert werden, **Then** speichert das System Ergebnisnotizen und Mediendateien automatisch lokal unter `_research/<datum>-<thema>/`, macht sie im Command-Center abspielbar und exportiert sie auf Wunsch nach Google Drive.
2. **Given** eine abgelaufene Browser-Session oder ein DOM-Fehler bei NotebookLM, **When** ein Auftrag eintrifft, **Then** öffnet der Circuit-Breaker innerhalb kurzer Frist, setzt den Graph-Knoten auf Gelb/Rot („Session erneuern“) und bietet direkten Fallback auf lokales Second Brain und Web-Suche ohne Blockade des Sprachassistenten.

---

### User Story 5 - Duale Privat-Weiche (Text & Screen) und Euro-Budget-Wächter (Priority: P4)

Als datenbewusster und kostenkontrollierter Nutzer möchte ich, dass persönliche Daten, API-Keys und sensible Fensterinhalte automatisch vor Cloud-KIs geschützt werden (lokale Verarbeitung bzw. schwarzer Platzhalter-Frame bei laufendem Audio) und dass Background-Karten bei Erreichen meines Monatslimits in Euro automatisch auf das kostenlose lokale Modell wechseln, ohne dass ein laufender Voice-Dialog mitten im Satz abbricht.

**Why this priority**: Sobald produktive Multi-Agent-Flows und Bridges laufen, sichert Phase 4 dauerhaft Privatsphäre und Kostenkontrolle im Alltag ab.

**Independent Test**: Ein Prompt mit API-Key oder Passwort wird vor Cloud-Versand lokal umgeleitet; beim Fokussieren eines Fensters auf der Blacklist sendet der Vision-Stream einen schwarzen Platzhalter-Frame bei aktivem Audio; beim Überschreiten des Euro-Limits schaltet eine neue Kanban-Karte automatisch auf lokal, während ein aktives Sprachgespräch ungestört weiterläuft.

**Acceptance Scenarios**:

1. **Given** eine Eingabe mit API-Keys, Passwörtern, Finanzdaten oder PII, **When** die Text-Privat-Weiche prüft, **Then** wird die Anfrage automatisch auf das lokale Modell umgeleitet statt an Cloud-Provider gesendet zu werden.
2. **Given** ein aktiver Screen-Vision-Stream und ein fokussiertes Fenster auf der Windows-Blacklist (z. B. Passwort-Tresor, `.env`-Editor, Banking), **When** der Fenster-Wächter den Treffer erkennt, **Then** pausiert der Bild-Stream automatisch über einen schwarzen Platzhalter-Frame, während Sprache und Audio unterbrechungsfrei weiterlaufen.
3. **Given** ein konfiguriertes monatliches Euro-Budget ist erreicht, **When** eine Warnung ausgelöst wird, **Then** werden alle Hintergrund-Kanban-Karten automatisch auf das kostenlose lokale Modell umgeleitet, laufende Live-Voice-Gespräche laufen jedoch ohne Abbruch zu Ende.

---

### Edge Cases

- Was passiert, wenn unter Windows noch Kindprozesse (`node`, Test-Runner, Build-Tools) Dateisperren in einem Karten-Worktree halten? → Aktives Beenden aller dem Worktree zugeordneten Kindprozesse vor `git worktree remove` mit kontrolliertem Retry und anschließendem `git worktree prune`.
- Was passiert, wenn parallele Worktrees riesige Build-/Dependency-Ordner duplizieren würden? → Erzwingen eines gemeinsamen Rust-Target-Caches sowie Shared-Store bzw. NTFS-Junctions für `node_modules`.
- Was passiert, wenn PowerShell-Skript-Richtlinien `.ps1`-Wrapper (wie `pnpm.ps1` / `npm.ps1`) blockieren? → Aufrufe unter Windows nutzen explizit `.cmd`-Einstiegspunkte oder direkte Node-Prozesse ohne Shell-Wrapper-Fehler.
- Was passiert, wenn ein Agent auf `429` oder abrupten Prozessabbruch läuft, bevor er eine eigene Zusammenfassung schreiben kann? → Zweistufiges Handoff: deterministisches Einsammeln von `git status`, `git diff --stat`, letzten Diff-Hunks und Terminal-Logs ohne KI-Token-Bedarf.
- Was passiert, wenn zwei Karten dieselben Dateien anfassen wollen oder ein Branch während langer Arbeit gegen `main` veraltet? → `scope.doNotTouch`-Schutz pro Karte plus automatischer `MergeDryRun` gegen `main` vor jedem Übergang nach `Review`.
- Was passiert, wenn auf einem Zielsystem optionale lokale Werkzeuge (z. B. Rust/Cargo oder einzelne Provider-CLIs) noch nicht installiert sind? → Saubere Vorprüfung mit eindeutiger Fehlermeldung und Degradierung auf verfügbare Provider der Kette.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Das System MUST auf dem bestehenden Desktop-Companion-Fundament (`Q1`) aufbauen und das schwebende Voice-/Overlay-Fenster getrennt vom neuen dedizierten Command-Center-Fenster (`Q5`) betreiben.
- **FR-002**: Das System MUST jede Aufgabe als lokale, Git-versionierte JSON- und Markdown-Karte unter `projects/board/` verwalten und jeder aktiven Karte genau einen isolierten Git-Worktree samt eigenem Feature-Branch zuweisen (`Q2`).
- **FR-003**: Das System MUST eine automatisch gepflegte, Null-Token-Repo-Karte (`REPO_MAP.md`) mit Dateipfaden, Exporten, Zeilennummern und Imports pflegen und bei Handoffs mit `ACTIVE_HANDOFF.md` sowie Agent-Kontextdateien (`CLAUDE.md`, `AGENTS.md`) synchronisieren (`Q12`).
- **FR-004**: Das System MUST den Kontextverbrauch und Provider-Zustand über drei Signale überwachen: exakte Token-Events aus Streams, Heuristik-Fallback (Tool-Calls, Turns, Dateigrößen) und harte Limit-/Cooldown-Signale (`Q3`, `Q13`).
- **FR-005**: Das System MUST bei >= 80 % Kontext-Auslastung, Limit, Budget-Softcap, manueller Kartenverschiebung oder Prozess-Crash einen zweistufigen Handoff auslösen — wahlweise per Checkpoint oder deterministischem Notfall-Paket ohne KI-Tokens (`Q3`, `Q12`).
- **FR-006**: Das System MUST Agenten über einen lokalen In-Process-A2A-Bus mit standardisiertem `AgentCard`-/`Task`-Vertrag und dünnem `localhost` JSON-RPC/SSE-Adapter anbinden sowie die konfigurierbare Standard-Kette `Claude Code → Codex → Gemini → Ollama lokal` unterstützen (`Q6`, `Q17`).
- **FR-007**: Das System MUST nach Fertigmeldung automatisch definierte `verify.commands` im Karten-Worktree ausführen, maximal 3 Fehlversuche (`maxVerifyRetries: 3`) erlauben, danach nach `Blocked` eskalieren und vor `Review` einen trockenen Merge-Test (`MergeDryRun`) gegen `main` bestehen (`Q7`, `Q14`, `Q15`).
- **FR-008**: Das System MUST Agenten den schreibenden Zugriff auf `verify.commands` sperren, Änderungen an bestehenden Testdateien im Review deutlich rot markieren und finalen Merge in `main` nur nach expliziter Klick- oder Sprach-Freigabe ausführen (`Q7`, `Q8`, `Q15`).
- **FR-009**: Das System MUST unter Windows den Worktree-Teardown gegen Dateisperren härten (Kindprozesse beenden, Retry, `git worktree prune`) sowie Shared-Caches (`CARGO_TARGET_DIR`, Shared-Store / NTFS-Junctions) nutzen (`Q14`).
- **FR-010**: Das System MUST im Command-Center eine interaktive radiale Graph-Welt mit 1-Klick-Toggles, Health-Ampel (Grün/Gelb/Rot), Knoten-Inspektor und Drag-&-Drop-Kanban-Ansicht bereitstellen (`Q5`).
- **FR-011**: Das System MUST die NotebookLM-Bridge über einen entkoppelten Circuit-Breaker schützen, lokale Ergebnisse (Zusammenfassungen, Audio- & Video-Overviews) unter `_research/<datum>-<thema>/` ablegen, im Command-Center abspielen und optional nach Google Drive exportieren (`Q4`, `Q9`, `Q17`).
- **FR-012**: Das System MUST sensible Texteingaben (PII, API-Keys, Passwörter, Finanzen) lokal umlenken (`privacy-router`) und bei aktiven Windows-Fenstern auf einer Blacklist den Vision-Bildstrom durch einen schwarzen Platzhalter-Frame pausieren, während Audio aktiv bleibt (`Q8`, `Q16`).
- **FR-013**: Das System MUST den Live-Verbrauch in Euro erfassen, bei Erreichen des Monatslimits warnen und Background-Kanban-Karten automatisch auf lokales Ollama umleiten, ohne laufende Live-Voice-Gespräche abzubrechen (`Q10`).
- **FR-014**: Das System MUST strikte Modularität gewährleisten: jedes neue Modul konzentriert sich auf eine Aufgabe (~150–180 Zeilen Kernlogik), neue Agenten und Konnektoren docken ausschließlich über definierte Bus- und Knoten-Verträge an (`Q1`, Nutzer-Anforderung Modularität).
- **FR-015**: Das System MUST die Arbeitsweise aus `Q11` wahren: Vor expliziter Freigabe für Phase 1 werden ausschließlich Spezifikations-, Architektur- und Planungsartefakte erstellt.

### Key Entities

- **KanbanCard**: Repräsentiert eine Git-versionierte Aufgabe (`id`, `title`, `status`, `goal`, `acceptanceCriteria`, `assignedChain`, `activeAgent`, `worktree`, `scope`, `handoff`, `verify`).
- **HandoffPacket**: Strukturierter Übergabezustand (`mode`: graceful/emergency_deterministic, `reason`, `contextPct`, `entryPoint`, `completedSteps`, `nextStep`, `rejectedApproaches`, `openQuestions`).
- **AgentCard & A2ATask**: Deklarative Beschreibung einer KI-Engine (Capabilities, Kostenprofil, Health/Cooldown, Execute-Adapter) und einer laufenden Bus-Aufgabe.
- **ConnectorNode**: Knoten der Graph-Welt (`id`, `kind`, `enabled`, `health`: green/yellow/red, `circuitState`, `quickActions`).
- **RepoMapIndex**: Tokenfreie Code-Übersicht (`REPO_MAP.md`) aus Pfaden, Exporten, Zeilennummern und Imports.
- **BudgetLedger & PrivacyPolicy**: Laufender Monatsverbrauch in Euro samt Soft-Cap-Status sowie Text- und Windows-Fenster-Blacklist-Regeln.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Eine reale Kanban-Aufgabe durchläuft vom Start bis zur Übergabe von Agent 1 auf Agent 2 im selben isolierten Arbeitsbereich vollständig automatisiert inklusive erfolgreichem deterministischen Crash-Handoff-Test innerhalb eines Einzel-Worktree-Durchlaufs ohne Datenverlust.
- **SC-002**: 100 % der fehlgeschlagenen Verify-Läufe werden nach spätestens 3 Versuchen deterministisch in `Blocked` überführt — 0 Endlos-Schleifen und 0 unautorisierte Änderungen an `verify.commands`.
- **SC-003**: Worktree-Anlage und -Teardown unter Windows hinterlassen nach Abschluss 0 verwaiste Sperrprozesse oder Git-Worktree-Leichen und vermeiden doppelte `node_modules`- und Rust-Target-Kopien vollständig.
- **SC-004**: Ein neuer Agent-Provider oder Konnektor lässt sich durch genau eine neue Adapter-Datei und einen Registry-Eintrag anbinden, ohne dass bestehende Bus-, Kanban- oder Voice-Kernmodule verändert werden müssen.
- **SC-005**: 100 % der in Tests definierten Blacklist-Fenster und PII-/Key-Muster blockieren den Cloud-Abfluss zuverlässig (schwarzer Vision-Frame bzw. lokale Umleitung), ohne ein laufendes Audio-Gespräch zu unterbrechen.
- **SC-006**: Ein simulierter NotebookLM-Session- oder DOM-Fehler führt in unter 5 Sekunden zur Umschaltung auf Gelb/Rot und Fallback ohne Absturz oder Hänger des restlichen Systems.

## Assumptions

- Die lokale Entwicklung und Ausführung erfolgt primär auf Windows 11 (`win32`), kompatibel zur plattformübergreifenden Struktur von `EricTechPro/jarvis`.
- Bestehende Google-/AI-Provider-Zugangsdaten und lokale Modelle (z. B. Ollama) werden vom Nutzer eingerichtet; fehlende lokale Toolchains (z. B. Rust/Cargo oder einzelne CLIs) werden vor Phase-1-Umsetzung explizit als Setup-Aufgabe im Plan ausgewiesen.
- Bis zur expliziten Freigabe (`Go Phase 1`) bleibt dieses Repository ein reines Spezifikations- und Planungs-Workspace; der eigentliche Code-Fork von `EricTechPro/jarvis` startet als erster Umsetzungsschritt nach Freigabe.
