# Jarvis – Schritt-für-Schritt-Anleitung: Nachbau, Ersteinrichtung & Google-Konnektoren

Diese Anleitung beschreibt komplett, wie du **Jarvis** selbst aus dem Quellcode nachbaust (oder weitergibst), für deinen PC einrichtest und **Chrome DevTools (Google Keep & NotebookLM)** sowie **Google Drive & Google Kalender** sauber verbindest.

---

## 1. Voraussetzungen zum Nachbauen (Entwickler-PC)

### Windows 11 (Primäre Zielplattform hier)
1. **Git für Windows** (enthält `Git\bin\bash.exe` – wichtig für `build.sh`; **nicht** WSL-`bash` nutzen).
2. **Node.js 22+** (z. B. über `fnm` oder offiziellen Installer, inkl. `npm`).
3. **Rust & Cargo** über [rustup.rs](https://rustup.rs/) (`rustc`, `cargo`).
4. **Visual Studio 2022 Build Tools** mit Workload *„Desktopentwicklung mit C++“* und aktuellem **Windows 10/11 SDK** (für `tauri`, `hands-win` und `voice-win`).

### macOS / Linux
- `Node.js 22+`, `Rust + Cargo` sowie die jeweiligen [Tauri v2 System-Voraussetzungen](https://v2.tauri.app/start/prerequisites/) (Xcode Command Line Tools auf macOS; WebKitGTK + ALSA + X11-Dev-Pakete auf Linux).

---

## 2. Jarvis aus dem Quellcode nachbauen & starten

1. **Repository klonen:**
   ```sh
   git clone <REPO-URL> jarvis
   cd jarvis
   ```
2. **Sidecar-Abhängigkeiten installieren & Tests ausführen:**
   - **Windows (PowerShell):** `.ps1`-Shims werden oft blockiert → direkt `npm.cmd` und `node` verwenden:
     ```powershell
     cd showcase\tauri\sidecar
     npm.cmd ci
     node test\run.mjs
     ```
   - **macOS / Linux:**
     ```sh
     cd showcase/tauri/sidecar && npm ci && npm test
     ```
3. **Rust-Helfer & Tests prüfen (optional, empfohlen):**
   ```powershell
   cargo test --manifest-path showcase\tauri\src-tauri\hands-win\Cargo.toml
   cargo test --manifest-path showcase\tauri\src-tauri\voice-win\Cargo.toml --target x86_64-pc-windows-msvc
   cargo test --manifest-path showcase\tauri\src-tauri\Cargo.toml --bins
   ```
4. **Gesamtes System bauen (`build.sh dev` oder Release `./build.sh`):**
   - **Windows (explizit mit Git Bash):**
     ```powershell
     & "C:\Program Files\Git\bin\bash.exe" -c "cd showcase/tauri && ./build.sh dev"
     ```
   - **macOS / Linux:**
     ```sh
     cd showcase/tauri && ./build.sh dev
     ```
   - Dabei werden Web-Dateien kopiert, der Node-Sidecar gebündelt (`dist/`), `jarvis-voice` / `jarvis-hands` kompiliert, die zentrale HTML-Doku (`docs/JARVIS_SYSTEM_DOKUMENTATION.html`) und `REPO_MAP.md` automatisch aktualisiert sowie das Hauptprogramm (`jarvis.exe` bzw. App-Bundle) gebaut.
5. **Windows Desktop-Verknüpfung aktualisieren:**
   ```powershell
   powershell -NoProfile -ExecutionPolicy Bypass -File showcase\tauri\update-desktop-shortcut.ps1
   ```

---

## 3. Ersteinrichtung nach dem Start (für Kollegen / Freunde)

Alle Nutzereinstellungen liegen lokal unter `~/Jarvis/Data` (Windows: `C:\Users\<Benutzer>\Jarvis\Data`):

- **`settings.json`**: Modellwahl, Hotkeys, Sicherheitsregeln und Subagenten-Crew (Beispiele: `docs/settings.live.example.json` und `docs/settings.classic.example.json`).
  - Empfohlene Sicherheitsbasis: `allowActions: true`, `skipAllow: false` (kritische Aktionen fragen immer vorher nach), `subagents: true`, `delegate: "ask"`.
- **`secrets.json`**: API-Keys und OAuth-Dateipfade werden unter Windows automatisch per **DPAPI** benutzergebunden verschlüsselt (macOS: Schlüsselbund über `jarvis-hands`, Linux: Secret Service).
- **`mcp.json`**: Liste aller aktiven MCP-Konnektoren (Geheimnisse stehen dort nur als `@jarvis-secret`).
- **KI-Anbieter einbinden:** Gemini-API-Key aus Google AI Studio (für Live-Sprache + Flash/Pro), optional Claude/Codex oder lokal **Ollama** (empfohlen ab 32k Kontext mit Vision & Tool-Calling).

---

## 4. Google & Chrome Konnektoren verbinden (Mit & ohne Browser)

Jarvis trennt Google-Dienste sauber nach dem besten Zugriffsweg:

| Dienst | Konnektor-ID | Modus | Benötigt Google Cloud OAuth? |
| :--- | :--- | :--- | :--- |
| **Google Keep** (`keep.google.com`) & **NotebookLM** | `chrome-devtools` (`npx -y chrome-devtools-mcp@latest`) | Browser (persistentes Profil) | **Nein** (nutzt deinen Chrome-Login) |
| **Google Drive, Docs & Sheets** | `gdrive` (`npx -y @piotr-agier/google-drive-mcp`) | Direkt per API / MCP (ohne Browser) | **Ja** (`gcp-oauth.keys.json`) |
| **Google Kalender** | `gcal` (`npx -y @cocal/google-calendar-mcp`) | Direkt per API / MCP (ohne Browser) | **Ja** (dieselbe `gcp-oauth.keys.json`) |

> **Wichtiger Hinweis:** Pakete wie `@feuerdev/keep-mcp`, `@browser-mcp/server` oder `@chrome-devtools/chrome-devtools-mcp` existieren auf npm nicht (`404`). Für Keep und NotebookLM ist `chrome-devtools-mcp@latest` der richtige, gewartete Weg.

### Schritt A: Chrome DevTools aktivieren (Keep, NotebookLM & Web)
1. In Jarvis den Tab **Verbindungen / Connections** öffnen und **`Chrome DevTools`** (`npx -y chrome-devtools-mcp@latest`) hinzufügen.
2. Beim ersten Öffnen einmal in Chrome bei `keep.google.com` und `notebooklm.google.com` anmelden — da Jarvis das Profil persistent hält (ohne `--isolated`), bleiben deine Logins erhalten.

### Schritt B: Google Cloud OAuth 2.0 einmalig für Drive & Kalender einrichten
Für Drive **und** Kalender zusammen reicht **ein einziges** Google Cloud Projekt und **eine gemeinsame JSON-Datei**:

1. **Im normalen Google Chrome** (nicht im eingebetteten Webview, um Passkey-/USB-Stick-Abfragen zu umgehen) öffnen: `https://console.cloud.google.com/apis/dashboard`.
2. Oben ein Projekt auswählen oder **Neues Projekt** anlegen (z. B. `Jarvis`).
3. Unter **APIs & Dienste → Bibliothek** aktivieren:
   - **Google Drive API**
   - **Google Calendar API**
   - *(optional auch **Gmail API**, **Google Docs API**, **Google Sheets API**)*
4. Unter **OAuth-Zustimmungsbildschirm** (falls noch nicht eingerichtet):
   - Nutzertyp **Extern** wählen, App-Namen + E-Mail angeben.
   - Unter **Zielgruppe / Testnutzer** unbedingt die **eigene Gmail-Adresse** eintragen (sonst blockiert Google im Testmodus die Anmeldung!).
5. Unter **Anmeldedaten → + Anmeldedaten erstellen → OAuth-Client-ID**:
   - Anwendungstyp: **Desktop-App** wählen, Namen vergeben (z. B. `Jarvis`) und **Erstellen** klicken.
   - Rechts auf **JSON herunterladen** klicken und die Datei stabil speichern unter:
     `C:\Users\<Benutzer>\Jarvis\Data\gcp-oauth.keys.json`
6. In Jarvis über **Connections** (oder über den Chat-Befehl `add_connection`) einbinden:
   - **Google Drive** (`gdrive`): Umgebungsvariable `GOOGLE_DRIVE_OAUTH_CREDENTIALS` = Pfad zur `gcp-oauth.keys.json`.
   - **Google Kalender** (`gcal`): Umgebungsvariable `GOOGLE_OAUTH_CREDENTIALS` = Pfad zur selben `gcp-oauth.keys.json`.
7. Beim allerersten Drive- bzw. Kalender-Befehl öffnet Google einmalig das Freigabe-Fenster im Browser. Danach speichert das MCP-Paket das Refresh-Token lokal und arbeitet komplett ohne Browser.

### Beispiel einer fertigen `mcp.json`
```json
{
  "mcpServers": {
    "chrome-devtools": {
      "command": "npx",
      "args": ["-y", "chrome-devtools-mcp@latest"],
      "enabled": true
    },
    "gdrive": {
      "command": "npx",
      "args": ["-y", "@piotr-agier/google-drive-mcp"],
      "enabled": true,
      "env": {
        "GOOGLE_DRIVE_OAUTH_CREDENTIALS": "@jarvis-secret"
      }
    },
    "gcal": {
      "command": "npx",
      "args": ["-y", "@cocal/google-calendar-mcp"],
      "enabled": true,
      "env": {
        "GOOGLE_OAUTH_CREDENTIALS": "@jarvis-secret"
      }
    }
  }
}
```

### Häufige Stolpersteine (Windows)
- **Immer `"npx"` statt `"npx.cmd"` angeben:** Node.js schlägt unter Windows bei direkt per `spawn()` ausgeführten `.cmd`-Dateien ohne Shell mit `EINVAL` fehl (CVE-2024-27980). `showcase/tauri/sidecar/mcp.mjs` (`resolveWinMcpCommand`) löst `"npx"` automatisch direkt auf `node.exe` + `npx-cli.js` / Paket-Binary auf.
- **Erststart dauert etwas länger:** Beim allerersten Aufruf lädt `npx` das Paket einmalig in den Cache (`DEFAULT_STDIO_TIMEOUT_MS = 120_000` ms).
- **Nach manuellen Änderungen an `mcp.json`:** Jarvis einmal beenden und über die Desktop-Verknüpfung neu starten.
