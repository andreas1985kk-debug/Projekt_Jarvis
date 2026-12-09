// The words Jarvis itself shows and says (overlay bubbles, ask fields, tool tags, panel notes, the desktop HUD) in
// the UI language (config.uiLang). Most of them are written in English, the HUD's in German: `loc` turns either
// into the other. Model replies are never touched here: their language is the prompt's job (OUTPUT_LANG_RULES).
// Unknown text passes through unchanged, so a missing entry shows the original, never nothing.
import { appendFileSync } from 'node:fs';

const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

const DE = {
  // said by Jarvis
  'Text only from now on.': 'Ab jetzt nur noch Text.',
  'VoiceStudio is ready. Turn on Voice and text to hear it.': 'VoiceStudio ist bereit. Schalte „Stimme und Text“ ein, um es zu hören.',
  'macOS wants your OK first: System Settings → General → Login Items, then switch Jarvis on.': 'macOS braucht zuerst dein OK: Systemeinstellungen → Allgemein → Anmeldeobjekte, dann Jarvis einschalten.',
  'Updates are off in this build.': 'Updates sind in diesem Build ausgeschaltet.',
  'Focus block ended. Nice work.': 'Fokuszeit vorbei. Gut gemacht.',
  'Putting together a diagnostics file…': 'Ich stelle eine Diagnosedatei zusammen…',
  'Windows is blocking the microphone. In the Privacy settings I just opened, turn on microphone access and "Let desktop apps access your microphone".': 'Windows blockiert das Mikrofon. Schalte in den gerade geöffneten Datenschutz-Einstellungen den Mikrofonzugriff und „Desktop-Apps Zugriff auf das Mikrofon erlauben“ ein.',
  'This version of macOS needs Dictation on for me to hear you. Turn it on in the Keyboard settings I just opened.': 'Diese macOS-Version braucht die Diktierfunktion, damit ich dich höre. Schalte sie in den gerade geöffneten Tastatur-Einstellungen ein.',
  'Fresh start. What are we doing?': 'Neuer Start. Was machen wir?',
  'Stopped syncing. Everything stays on this computer, and the folder copy is left as it was.': 'Synchronisierung gestoppt. Alles bleibt auf diesem Computer, die Kopie im Ordner bleibt, wie sie ist.',
  'Press your talk shortcut': 'Drücke dein Sprech-Kürzel',
  // ask fields and buttons
  'A new item': 'Neuer Eintrag', 'The item': 'Der Eintrag', 'API key': 'API-Schlüssel', 'Ask me anything…': 'Frag mich etwas…',
  'Type FORGET to erase everything I remember': 'Tippe FORGET, um alles zu löschen, was ich mir gemerkt habe',
  'Sync passphrase': 'Sync-Passphrase', 'Allow': 'Erlauben', "Don't allow": 'Nicht erlauben', 'Yes': 'Ja', 'No': 'Nein',
  'Listening…': 'Hört zu…',
  // tool tags on the overlay ("<label> <detail>", from anim())
  'looking at': 'schaut auf', 'checking': 'prüft', 'reading': 'liest', 'working in': 'arbeitet in', 'looking in': 'schaut in',
  'searching for': 'sucht nach', 'editing': 'bearbeitet', 'creating': 'erstellt', 'running': 'führt aus', 'searching': 'durchsucht',
  'saving': 'speichert', 'forgetting': 'vergisst', 'focusing': 'Fokus', 'ending': 'beendet', 'snoozing': 'verschiebt',
  'updating': 'aktualisiert', 'connecting': 'verbindet', 'using': 'nutzt', 'scheduling': 'plant', 'starting': 'startet', 'opening': 'öffnet',
  'your screen': 'deinen Bildschirm', 'your windows': 'deine Fenster', 'a picture': 'ein Bild', 'the web': 'das Web',
  'a reminder': 'eine Erinnerung', 'focus': 'Fokus', 'an app': 'eine App', 'a job': 'einen Job', 'a folder': 'einen Ordner', 'a page': 'eine Seite',
  'the microphone': 'das Mikrofon', 'speech recognition': 'die Spracherkennung',
  // the recent list (activity.mjs describe())
  'Checking your windows': 'Prüft deine Fenster', 'Checked your windows': 'Deine Fenster geprüft',
  'Reading a window': 'Liest ein Fenster', 'Read a window': 'Ein Fenster gelesen',
  'Working in an app': 'Arbeitet in einer App', 'Worked in an app': 'In einer App gearbeitet',
  'Drawing on your screen': 'Zeichnet auf deinen Bildschirm', 'Drew on your screen': 'Auf deinen Bildschirm gezeichnet',
  'Changing the drawing': 'Ändert die Zeichnung', 'Changed the drawing': 'Zeichnung geändert',
  'Looking at a picture': 'Schaut ein Bild an', 'Looked at a picture': 'Ein Bild angesehen',
  'Searching your files': 'Durchsucht deine Dateien', 'Searched your files': 'Deine Dateien durchsucht',
  'Running a command': 'Führt einen Befehl aus', 'Ran a command': 'Einen Befehl ausgeführt',
  'Searching the web': 'Sucht im Web', 'Searched the web': 'Im Web gesucht',
  'Adding a reminder': 'Legt eine Erinnerung an', 'Added a reminder': 'Erinnerung angelegt',
  'Updating a reminder': 'Ändert eine Erinnerung', 'Updated a reminder': 'Erinnerung geändert',
  'Forgetting it': 'Vergisst es', 'Forgot it': 'Vergessen',
  'Starting a focus block': 'Startet eine Fokuszeit', 'Started a focus block': 'Fokuszeit gestartet',
  'Ending the focus block': 'Beendet die Fokuszeit', 'Ended the focus block': 'Fokuszeit beendet',
  'Snoozing a reminder': 'Verschiebt eine Erinnerung', 'Snoozed a reminder': 'Erinnerung verschoben',
  'Forgetting a skill': 'Vergisst eine Fähigkeit', 'Forgot a skill': 'Fähigkeit vergessen',
  'Checking connections': 'Prüft Verbindungen', 'Checked connections': 'Verbindungen geprüft',
  'No local model is connected. Add one on the Model page, Accounts tab.': 'Kein lokales Modell verbunden. Trag eins auf der Seite „KI-Modell“ im Tab „Konten“ ein.',
  'Opening a window': 'Öffnet ein Fenster', 'Opened a window': 'Fenster geöffnet',
  'Starting a background agent': 'Startet einen Hintergrund-Agenten', 'Started a background agent': 'Hintergrund-Agent gestartet',
  'Starting a job': 'Startet einen Job', 'Started a job': 'Job gestartet', 'Updating a job': 'Ändert einen Job', 'Updated a job': 'Job geändert',
  // background agents (agents.mjs states) on the HUD
  'working': 'arbeitet', 'waiting': 'wartet auf dich', 'done': 'fertig', 'failed': 'fehlgeschlagen', 'stopped': 'gestoppt',
  // the panel's status line and the step trail's headline
  'Thinking': 'Denkt nach', 'Ready': 'Bereit', 'Not signed in': 'Nicht angemeldet',
  'YOUR REQUEST': 'DEIN AUFTRAG', 'ALL DONE': 'ALLES ERLEDIGT',
  'Okay, stopping.': 'Okay, ich höre auf.',
  // why a command, file, link or connection was asked about or refused (safety.mjs, tools.mjs)
  'that': 'das',
  'This deletes folders and everything inside them.': 'Das löscht Ordner und alles darin.',
  'This deletes files.': 'Das löscht Dateien.',
  'Force-pushing can erase work on the remote.': 'Force-Push kann Arbeit auf dem Remote löschen.',
  '`find` here also changes or runs things.': '`find` ändert oder startet hier auch Dinge.',
  '`sort -o` writes a file.': '`sort -o` schreibt eine Datei.',
  '`uniq` with two files writes the second one.': '`uniq` mit zwei Dateien schreibt die zweite.',
  '`xxd` here writes a file.': '`xxd` schreibt hier eine Datei.',
  '`tree -o` writes a file.': '`tree -o` schreibt eine Datei.',
  '`file -C` writes a file.': '`file -C` schreibt eine Datei.',
  '`less` here writes a log file.': '`less` schreibt hier eine Logdatei.',
  '`man` here runs another program.': '`man` startet hier ein anderes Programm.',
  '`fd` here runs a command on each file.': '`fd` führt hier für jede Datei einen Befehl aus.',
  '`sysctl` here changes system settings.': '`sysctl` ändert hier Systemeinstellungen.',
  '`git` here writes a file or runs a diff program.': '`git` schreibt hier eine Datei oder startet ein Diff-Programm.',
  'Setting environment variables can change what that program runs.': 'Umgebungsvariablen zu setzen kann ändern, was das Programm ausführt.',
  "I couldn't read that command clearly.": 'Diesen Befehl konnte ich nicht eindeutig lesen.',
  "I can't tell which folder that runs in.": 'Ich kann nicht sagen, in welchem Ordner das läuft.',
  'It can change, send or delete things.': 'Das kann Dinge ändern, senden oder löschen.',
  "The server doesn't say it only reads.": 'Der Server sagt nicht, dass er nur liest.',
  'That command is empty.': 'Dieser Befehl ist leer.',
  'That is a fork bomb.': 'Das ist eine Fork-Bombe.',
  'Downloading a script and running it straight away skips every check.': 'Ein Skript herunterzuladen und sofort auszuführen umgeht jede Prüfung.',
  'That is raw evidence in your second brain, so it is read-only.': 'Das sind Rohdaten aus deinem Second Brain, deshalb nur lesbar.',
  'That folder is private to this computer: only a local model may read it.': 'Dieser Ordner ist privat auf diesem Computer: nur ein lokales Modell darf ihn lesen.',
  'That folder is private to this computer: only a local model may read it. I can\'t tell which folder that runs in.': 'Dieser Ordner ist privat auf diesem Computer: nur ein lokales Modell darf ihn lesen. Ich kann nicht sagen, in welchem Ordner das läuft.',
  'Kanban card files in projects/board/ cannot be mutated directly via shell commands.': 'Kanban-Karten in projects/board/ können nicht direkt per Shell-Befehl geändert werden.',
  '`diskutil` would erase or change a disk.': '`diskutil` würde eine Platte löschen oder ändern.',
  '`dd` writing to a file or disk can wipe it.': '`dd` kann beim Schreiben auf eine Datei oder Platte sie leeren.',
  '`security` would read or change your saved passwords and certificates.': '`security` würde deine gespeicherten Passwörter und Zertifikate lesen oder ändern.',
  '`reg` would change the Windows registry.': '`reg` würde die Windows-Registry ändern.',
  '`secret-tool` reads or changes your saved passwords.': '`secret-tool` liest oder ändert deine gespeicherten Passwörter.',
  '`systemctl` here installs, starts or stops background services.': '`systemctl` installiert, startet oder stoppt hier Hintergrunddienste.',
  'that PowerShell command downloads and runs code, or deletes whole folders.': 'dieser PowerShell-Befehl lädt Code herunter und führt ihn aus oder löscht ganze Ordner.',
  '`kill` on every process would crash the Mac.': '`kill` auf alle Prozesse würde den Mac zum Absturz bringen.',
  '`rm` on a whole folder like your home, Desktop or Documents would delete too much.': '`rm` auf einen ganzen Ordner wie Benutzerordner, Desktop oder Dokumente würde zu viel löschen.',
  '`mv` of your whole home folder or a system folder would break the Mac.': '`mv` deines ganzen Benutzerordners oder eines Systemordners würde den Mac kaputt machen.',
  'Nothing to open.': 'Nichts zu öffnen.',
  'Nothing (or far too much) to type.': 'Nichts (oder viel zu viel) zum Tippen.',
  'Nothing (or far too much) to copy.': 'Nichts (oder viel zu viel) zum Kopieren.',
  'A button needs words to ask.': 'Ein Button braucht Wörter zum Fragen.',
  'A button can only ask, open a link or copy.': 'Ein Button kann nur fragen, einen Link öffnen oder kopieren.',
  'Typing into apps is switched off (Allow File Edits & Commands).': 'Tippen in Apps ist ausgeschaltet (Dateien, Apps & Windows steuern).',
  'The name must be 1 to 32 letters, digits, dashes or underscores.': 'Der Name darf nur 1 bis 32 Buchstaben, Ziffern, Bindestriche oder Unterstriche haben.',
  'A connection needs either a command (a server on this computer) or a url (a remote one), not both.': 'Eine Verbindung braucht entweder einen Befehl (ein Server auf diesem PC) oder eine URL (ein entfernter), nicht beides.',
  "That isn't a valid address.": 'Das ist keine gültige Adresse.',
  "That isn't a valid link.": 'Das ist kein gültiger Link.',
  'I only fetch http and https pages.': 'Ich rufe nur http- und https-Seiten ab.',
  'Links with passwords in them are blocked.': 'Links mit Passwörtern darin sind blockiert.',
  'Addresses with passwords in them are blocked; a key goes in its own field.': 'Adressen mit Passwörtern darin sind blockiert; ein Schlüssel gehört in sein eigenes Feld.',
  'A remote server needs an https address (plain http only on this computer).': 'Ein entfernter Server braucht eine https-Adresse (http nur auf diesem PC).',
  'The command has shell symbols in it (; & | ` $ < >); give the program and its arguments plainly.': 'Der Befehl enthält Shell-Zeichen (; & | ` $ < >); gib Programm und Argumente einzeln an.',
  "Inline code in the arguments is blocked; use the server's own package or program.": 'Inline-Code in den Argumenten ist blockiert; nutze das eigene Paket oder Programm des Servers.',
  'Agents cannot modify verify.commands or immutableByAgent on Kanban board cards.': 'Agenten dürfen verify.commands oder immutableByAgent auf Kanban-Karten nicht ändern.',
  'Kanban board cards require valid JSON with untouched verify rules.': 'Kanban-Karten brauchen gültiges JSON mit unveränderten Prüfregeln.',
  'Kanban card verify.immutableByAgent cannot be disabled by agents.': 'verify.immutableByAgent auf Kanban-Karten kann von Agenten nicht abgeschaltet werden.',
  'Existing Kanban verify rules could not be verified.': 'Die vorhandenen Prüfregeln der Kanban-Karte konnten nicht geprüft werden.',
  'Kanban card verify.commands and immutableByAgent are read-only for agents.': 'verify.commands und immutableByAgent auf Kanban-Karten sind für Agenten schreibgeschützt.',
  'That card has no folder to hand over.': 'Diese Karte hat keinen Ordner zum Übergeben.',
  'Only web and email links open from a reply.': 'Aus einer Antwort öffnen nur Web- und E-Mail-Links.',
  'File edits and commands are switched off. Tell the user to turn on "Allow File Edits & Commands" in the system tray menu or Panel -> General if they want this.': 'Dateien bearbeiten und Befehle sind ausgeschaltet. Schalte „Dateien, Apps & Windows steuern“ im Tray-Menü oder im Panel unter „Allgemein“ ein, wenn du das willst.',
};

// Why a blocked program is blocked (safety.mjs BLOCKED_PROGRAMS): "`sudo` needs admin rights."
const WHY_DE = {
  'needs admin rights': 'braucht Administratorrechte', 'switches user': 'wechselt den Benutzer', 'erases disks': 'löscht Platten',
  'edits disk partitions': 'ändert Partitionen', 'edits disks': 'ändert Platten', 'changes Mac security': 'ändert die Mac-Sicherheit',
  'changes firmware settings': 'ändert Firmware-Einstellungen', 'changes how the Mac boots': 'ändert, wie der Mac startet',
  'shuts the Mac down': 'fährt den Mac herunter', 'restarts the Mac': 'startet den Mac neu',
  'installs or stops background services': 'installiert oder stoppt Hintergrunddienste', 'installs or stops services': 'installiert oder stoppt Dienste',
  'schedules commands to run on their own': 'plant Befehle ein, die von selbst laufen', 'resets privacy permissions': 'setzt Datenschutz-Berechtigungen zurück',
  'changes system settings': 'ändert Systemeinstellungen', 'changes system settings for good': 'ändert Systemeinstellungen dauerhaft',
  'edits user accounts': 'ändert Benutzerkonten', 'changes passwords': 'ändert Passwörter', 'changes protected file flags': 'ändert geschützte Dateiflags',
  'loads kernel code': 'lädt Kernel-Code', 'changes app security checks': 'ändert die Sicherheitsprüfungen von Apps',
  'shreds files': 'zerstört Dateien endgültig', 'repairs disks': 'repariert Platten', 'mounts disks': 'bindet Platten ein', 'unmounts disks': 'wirft Platten aus',
  'changes how Windows boots': 'ändert, wie Windows startet', 'deletes backups': 'löscht Sicherungen', 'takes over protected files': 'übernimmt geschützte Dateien',
  'can wipe disk space': 'kann Speicherplatz leeren', 'changes network and firewall settings': 'ändert Netzwerk- und Firewall-Einstellungen',
  'starts programs as background services': 'startet Programme als Hintergrunddienste', 'reads your saved passwords': 'liest deine gespeicherten Passwörter',
};

// Most specific first: a sentence must never be caught by a short activity pattern below it.
const PATS_DE = [
  // safety.mjs and tools.mjs: why something was asked about or refused, with the path, command or link kept as it is
  [/^Blocked for safety: (.+)$/s, (_, r) => `Aus Sicherheitsgründen blockiert: ${tr(r)}`],
  [/^Run `(.+)`\?(.*)$/s, (_, c, w) => `\`${c}\` ausführen?${w ? ` ${tr(w.trim())}` : ''}`],
  [/^I can't tell which files (.+) would match\.$/, (_, t) => `Ich kann nicht sagen, welche Dateien ${t} treffen würde.`],
  [/^Overwrite (.+)\?$/, (_, p) => `${p} überschreiben?`],
  [/^Connect to (.+)$/, (_, u) => `Mit ${u} verbinden?`],
  [/^Run (.+)$/, (_, c) => `${c} ausführen?`],
  [/^I only hand work to (.+)\.$/, (_, l) => `Ich übergebe Arbeit nur an ${l}.`],
  [/^(.+) holds passwords or keys, so I never read it\.$/, (_, p) => `${p} enthält Passwörter oder Schlüssel, deshalb lese ich sie nie.`],
  [/^(.+) holds passwords or keys, so I never touch it\.$/, (_, p) => `${p} enthält Passwörter oder Schlüssel, deshalb fasse ich sie nie an.`],
  [/^(.+) matches files with passwords or keys, so I never touch it\.$/, (_, t) => `${t} trifft Dateien mit Passwörtern oder Schlüsseln, deshalb fasse ich sie nie an.`],
  [/^(.+) is another app's private data\. Reading it sets off macOS privacy prompts\.$/, (_, p) => `${p} sind private Daten einer anderen App. Sie zu lesen löst macOS-Datenschutzabfragen aus.`],
  [/^Searching all of (.+) reaches into other apps' data and sets off macOS privacy prompts\. Pick a specific folder, or use Spotlight \(mdfind\) to find files by name\.$/, (_, p) => `Eine Suche in ganz ${p} greift in die Daten anderer Apps und löst macOS-Datenschutzabfragen aus. Wähle einen bestimmten Ordner oder suche mit Spotlight (mdfind) nach Dateinamen.`],
  [/^Searching (.+) would reach into a folder only a local model may read\. Search the other folders one by one\.$/, (_, p) => `Eine Suche in ${p} würde einen Ordner erreichen, den nur ein lokales Modell lesen darf. Durchsuche die anderen Ordner einzeln.`],
  [/^(.+) is a protected file \(keys, settings, startup scripts or an app\), so I won't write to it\.$/, (_, p) => `${p} ist eine geschützte Datei (Schlüssel, Einstellungen, Startskripte oder eine App), deshalb schreibe ich nicht hinein.`],
  [/^I only write files inside your home folder, not (.+)\.$/, (_, p) => `Ich schreibe Dateien nur in deinen Benutzerordner, nicht nach ${p}.`],
  [/^`(.+)` here runs another program on each file\.$/, (_, n) => `\`${n}\` startet hier für jede Datei ein anderes Programm.`],
  [/^`(.+)` here would reach your saved passwords or background services\.$/, (_, n) => `\`${n}\` würde hier an deine gespeicherten Passwörter oder Hintergrunddienste kommen.`],
  [/^`(.+)` (.+)\.$/, (_, n, w) => `\`${n}\` ${WHY_DE[w] ?? w}.`],
  [/^piping into `(.+)` runs code that hasn't been checked \(like a downloaded script\)\.$/, (_, n) => `Eine Pipe nach \`${n}\` führt ungeprüften Code aus (wie ein heruntergeladenes Skript).`],
  [/^stopping (.+) would break the Mac until a restart\.$/, (_, p) => `${p} zu stoppen würde den Mac bis zum Neustart lahmlegen.`],
  [/^changing permissions on all of (.+) could lock you out of your files\.$/, (_, t) => `Die Rechte von ${t} zu ändern könnte dich von deinen Dateien aussperren.`],
  [/^(.+) is a script, installer or app that would run, so I won't open it\. Open it yourself if you trust it\.$/, (_, t) => `${t} ist ein Skript, Installationsprogramm oder eine App, die starten würde, deshalb öffne ich sie nicht. Öffne sie selbst, wenn du ihr vertraust.`],
  [/^(.+) is a system file, so I won't open it\.$/, (_, t) => `${t} ist eine Systemdatei, deshalb öffne ich sie nicht.`],
  [/^"(.+)" isn't an app name\.$/, (_, t) => `„${t}“ ist kein App-Name.`],
  [/^I only open web, mail, settings and safe app links, not (.+): links\.$/, (_, s) => `Ich öffne nur Web-, Mail-, Einstellungs- und sichere App-Links, keine ${s}:-Links.`],
  [/^(.+) (is on your own computer or network|leads to your own computer or network), so I won't fetch it\.$/, (_, h, w) => `${h} ${w.startsWith('is') ? 'liegt auf' : 'führt auf'} deinem eigenen PC oder Netzwerk, deshalb rufe ich es nicht ab.`],
  [/^(.+) is on your local network; only public servers or this computer\.$/, (_, h) => `${h} liegt in deinem lokalen Netzwerk; nur öffentliche Server oder dieser PC.`],
  [/^(.+) can run anything, so it can't start a connection\. Use the server's own command \(npx, uvx, docker or its program\)\.$/, (_, p) => `${p} kann alles ausführen und deshalb keine Verbindung starten. Nutze den eigenen Befehl des Servers (npx, uvx, docker oder sein Programm).`],
  [/^That skill can't be saved: (.+)\.$/, (_, w) => `Diesen Skill kann ich nicht speichern: ${w}.`],
  [/^(.+) isn't something a drawing can do\.$/, (_, k) => `${k} kann eine Zeichnung nicht tun.`],
  // the step trail and the panel's status line
  [/^(\d+) DONE · (\d+) SKIPPED$/, (_, a, b) => `${a} erledigt · ${b} übersprungen`],
  [/^(\d+) OF (\d+) DONE$/, (_, a, b) => `${a} von ${b} erledigt`],
  [/^Signing in to (.+)$/, (_, p) => `Anmeldung bei ${p}…`],
  [/^(.+) stopped answering for two minutes, so I gave up on that one\. Ask me again\?$/, (_, p) => `${p} hat zwei Minuten lang nicht geantwortet, deshalb habe ich aufgegeben. Frag mich noch einmal?`],
  [/^(.+) is waiting for your yes: (.+)$/s, (_, t, q) => `${t} wartet auf dein Ja: ${q}`],
  [/^Done: (.+)$/s, (_, t) => `Erledigt: ${t}`],
  [/^Opening (.+) in your browser\. Sign in there!$/, (_, p) => `Ich öffne ${p} in deinem Browser. Melde dich dort an!`],
  [/^Opening (.+)'s sign-in in your browser\.$/, (_, p) => `Ich öffne die Anmeldung für ${p} in deinem Browser.`],
  [/^(.+)'s sign-in didn't finish: (.+)$/s, (_, p, e) => `Die Anmeldung bei ${p} wurde nicht abgeschlossen: ${e}`],
  [/^Signed in to (.+)\. Let's go!$/, (_, p) => `Bei ${p} angemeldet. Los geht’s!`],
  [/^Got it\. (.+) is connected\.$/, (_, p) => `Alles klar. ${p} ist verbunden.`],
  [/^(.+) is connected\.$/, (_, p) => `${p} ist verbunden.`],
  [/^(.+) is removed\.$/, (_, p) => `${p} ist entfernt.`],
  [/^You're up to date \((.+)\)\.$/, (_, v) => `Du bist auf dem neuesten Stand (${v}).`],
  [/^Jarvis (\S+) is out\. Pick Get Jarvis \S+ in my (.+) icon's menu for the download page\.$/, (_, v, t) => `Jarvis ${v} ist da. Wähle im Menü meines ${t}-Symbols den Download-Eintrag.`],
  [/^Jarvis (\S+) is ready\. .+ and pick Install and Restart\. I'll be right back\.$/, (_, v) => `Jarvis ${v} ist bereit. Wähle im Menü meines Symbols „Installieren und neu starten“. Bin gleich zurück.`],
  [/^I opened the download page for Jarvis (\S+)\. Install it the way you installed me\.$/, (_, v) => `Ich habe die Download-Seite für Jarvis ${v} geöffnet. Installiere es so, wie du mich installiert hast.`],
  [/^Downloading Jarvis (\S+)…$/, (_, v) => `Lade Jarvis ${v} herunter…`],
  [/^Installed (\S+)\. Restarting!$/, (_, v) => `${v} installiert. Starte neu!`],
  [/^(.+) You can always grab it from (\S+)\.$/s, (_, t, u) => `${tr(t)} Du kannst sie jederzeit von ${u} holen.`],
  [/^Saved (.+) in (.+)\. Attach it to an issue at (\S+), or send it to whoever is helping you\.$/, (_, f, w, u) => `${f} in ${w} gespeichert. Hänge die Datei an ein Issue auf ${u} an oder schick sie an die Person, die dir hilft.`],
  [/^Saved it to (.+) as “(.+)”(, and copied it)?\.$/, (_, d, f, c) => `In ${d} als „${f}“ gespeichert${c ? ' und kopiert' : ''}.`],
  [/^My voice is ready\. (.+) to talk to me\.$/, (_, h) => `Meine Stimme ist bereit. ${tr(h)}, um mit mir zu sprechen.`],
  [/^Hold (.+) while you talk$/, (_, k) => `Halte ${k.replace(' and ', ' und ')} gedrückt, während du sprichst`],
  [/^Hold (.+)$/, (_, k) => `Halte ${k.replace(' and ', ' und ')} gedrückt`],
  [/^I couldn't download my voice\. ?(.*)$/s, (_, e) => `Ich konnte meine Stimme nicht herunterladen. ${e}`.trim()],
  [/^Still downloading my voice: (\d+)% done\.$/, (_, n) => `Meine Stimme lädt noch: ${n} % fertig.`],
  [/^Downloading my voice \((.+), just this once\)\. I'll tell you when it's ready\.$/, (_, s) => `Ich lade meine Stimme herunter (${s}, nur einmal). Ich sage Bescheid, wenn sie bereit ist.`],
  [/^I need access to (.+) to hear you\. Turn on Jarvis in the Privacy settings I just opened\.$/, (_, w) => `Ich brauche Zugriff auf ${tr(w)}, um dich zu hören. Schalte Jarvis in den gerade geöffneten Datenschutz-Einstellungen ein.`],
  [/^Voice is off\. Switch it on on the Listening page in (.+)\.$/, (_, p) => `Die Spracheingabe ist aus. Schalte sie in ${p} auf der Seite „Zuhören & Mikro“ ein.`],
  [/^Done\. I forgot (\d+) things? about you\.$/, (_, n) => `Erledigt. Ich habe ${n} ${n === '1' ? 'Sache' : 'Dinge'} über dich vergessen.`],
  [/^Heavy jobs will use (.+)\.$/, (_, m) => `Schwere Aufgaben nutzen ${m}.`],
  [/^Switched to (.+?)\.( It looks like a small model.*)?$/, (_, m, s) => `Gewechselt zu ${m}.${s ? ' Das sieht nach einem kleinen Modell aus, der Lite-Modus passt vielleicht besser: schalte ihn auf der Seite „KI-Modell“ ein.' : ''}`],
  [/^Reminder: (.+)$/s, (_, t) => `Erinnerung: ${t}`],
  [/^(.+) Do it on the Model page in (.+)\.$/s, (_, t, p) => `${t} Erledige das in ${p} auf der Seite „KI-Modell“.`],
  [/^(.+) Replies are text until then; I won't switch to a paid voice on my own\.$/s, (_, t) => `${t} Bis dahin antworte ich nur als Text; zu einer kostenpflichtigen Stimme wechsle ich nicht von selbst.`],
  [/^I couldn't remove the key.*\. Try again in a moment\.$/, () => 'Ich konnte den Schlüssel nicht entfernen. Versuch es gleich noch einmal.'],
  [/^(.+) key removed\.( I'll use the Gemini key.*| Replies are text only\.)?$/, (_, n, r) => `${n}-Schlüssel entfernt.${!r ? '' : /Gemini/.test(r) ? ' Ich nutze den Gemini-Schlüssel von der Seite „KI-Modell“.' : ' Antworten kommen jetzt nur als Text.'}`],
  [/^That doesn't look like a (.+) key\. Copy it again from (.+)\.$/, (_, n, s) => `Das sieht nicht nach einem ${n}-Schlüssel aus. Kopiere ihn noch einmal von ${s}.`],
  [/^(.+) took that key but won't speak with it: (.+)\.$/s, (_, n, w) => `${n} hat den Schlüssel angenommen, spricht damit aber nicht: ${w}.`],
  [/^(.+) key saved, but it won't speak yet: (.+)\. Replies are text until it does\.$/s, (_, n, w) => `${n}-Schlüssel gespeichert, spricht aber noch nicht: ${w}. Bis dahin antworte ich nur als Text.`],
  [/^I couldn't save the sync key.*, so I won't sync\. Try again in a moment\.$/, () => 'Ich konnte den Sync-Schlüssel nicht speichern, deshalb synchronisiere ich nicht. Versuch es gleich noch einmal.'],
  [/^(.+) API key$/, (_, n) => `${n}-API-Schlüssel`],
  [/^Run `(.+)`\?(.*)$/s, (_, c, w) => `\`${c}\` ausführen?${w}`],
  [/^(.+) Type y to allow\.$/s, (_, t) => `${tr(t)} Tippe y zum Erlauben.`],
  // the recent list (activity.mjs)
  [/^Starting the agent (.+)$/, (_, t) => `Startet den Agenten ${t}`],
  [/^Started the agent (.+)$/, (_, t) => `Agent ${t} gestartet`],
  [/^Couldn't finish: (.+)$/, (_, t) => `Nicht geschafft: ${tr(cap(t))}`],
  [/^Handed off: (.+)$/s, (_, t) => `Übergeben: ${t}`],
  [/^Learned: (.+)$/, (_, t) => `Gelernt: ${t}`],
  [/^Improved: (.+)$/, (_, t) => `Verbessert: ${t}`],
  [/^Looking at a picture on (.+)$/, (_, t) => `Schaut ein Bild auf ${t} an`],
  [/^Looked at a picture on (.+)$/, (_, t) => `Bild auf ${t} angesehen`],
  [/^Looking at (.+)$/, (_, t) => `Schaut auf ${tr(t)}`],
  [/^Looked at (.+)$/, (_, t) => `${cap(tr(t))} angesehen`],
  [/^Reading (.+)$/, (_, t) => `Liest ${t}`],
  [/^Read (.+)$/, (_, t) => `${t} gelesen`],
  [/^Working in (.+)$/, (_, t) => `Arbeitet in ${t}`],
  [/^Worked in (.+)$/, (_, t) => `In ${t} gearbeitet`],
  [/^Looking in (.+)$/, (_, t) => `Schaut in ${t}`],
  [/^Looked in (.+)$/, (_, t) => `In ${t} nachgesehen`],
  [/^Saving (.+)$/, (_, t) => `Speichert ${t}`],
  [/^Saved (.+)$/, (_, t) => `${t} gespeichert`],
  [/^Opening (.+)$/, (_, t) => `Öffnet ${t}`],
  [/^Opened (.+)$/, (_, t) => `${t} geöffnet`],
  [/^Following (.+)$/, (_, t) => `Folgt ${t}`],
  [/^Followed (.+)$/, (_, t) => `${t} befolgt`],
  [/^Learning (.+)$/, (_, t) => `Lernt ${t}`],
  [/^Connecting (.+)$/, (_, t) => `Verbindet ${t}`],
  [/^Connected (.+)$/, (_, t) => `${t} verbunden`],
  [/^Removing (.+)$/, (_, t) => `Entfernt ${t}`],
  [/^Removed (.+)$/, (_, t) => `${t} entfernt`],
  [/^Checking (.+)$/, (_, t) => `Prüft ${t}`],
  [/^Checked (.+)$/, (_, t) => `${t} geprüft`],
  [/^Using (.+)$/, (_, t) => `Nutzt ${t}`],
  [/^Used (.+)$/, (_, t) => `${t} genutzt`],
  [/^Scheduling (.+)$/, (_, t) => `Plant ${t}`],
  [/^Scheduled (.+)$/, (_, t) => `${t} geplant`],
];

// The HUD's own words are German: these are its English.
const EN = {
  'Live verbindet…': 'Live connecting…', 'Live hört zu…': 'Live listening…', 'Live denkt nach…': 'Live thinking…', 'Spricht…': 'Speaking…',
  'Apps & PC': 'Apps & PC', 'Kürzel': 'Shortcut', 'Live-Gespräch / Halten+Kreis': 'Live call / hold+circle', 'Mikrofon / Halten+Kreis': 'Microphone / hold+circle',
  'Chatfenster': 'Chat window', 'Sehen (Stift/Viereck)': 'See (pen/box)', 'Jarvis zeigen': 'Show Jarvis', 'Aufgaben-Liste': 'Task list',
  'Schließen / Stopp': 'Close / stop', 'Spracheingabe wird auf diesem Computer nicht unterstützt.': 'Voice input is not supported on this computer.',
};
const PATS_EN = [
  [/^Nutzt: (.+)$/, (_, t) => `Using: ${t}`],
  [/^Projekt-Graph mit (\d+) Dateien in (\d+) Modulen erstellt\.$/, (_, f, m) => `Project graph built: ${f} files in ${m} modules.`],
  [/^Projektordner "(.+)" unter (.+) angelegt\.$/, (_, s, d) => `Project folder "${s}" created in ${d}.`],
];

let current = 'de';
/** text in `lang` (default: the language set with setUiLang). */
export function tr(text, lang = current) {
  if (typeof text !== 'string' || !text.trim()) return text;
  const [dict, pats] = lang === 'de' ? [DE, PATS_DE] : lang === 'en' ? [EN, PATS_EN] : [null, null];
  if (!dict) return text;
  const lead = text.match(/^\s*/)[0], core = text.trim(), trail = text.slice(lead.length + core.length);
  if (Object.hasOwn(dict, core)) return lead + dict[core] + trail;
  for (const [re, fn] of pats) { const m = core.match(re); if (m) return lead + fn(...m) + trail; }
  // Finding what's still English: run with JARVIS_I18N_LOG=1 (the app log) or JARVIS_I18N_LOG=<file>.
  if (process.env.JARVIS_I18N_LOG && lang === 'de' && /^[A-Z][\x20-\x7e]{12,}$/.test(core)) {
    if (process.env.JARVIS_I18N_LOG === '1') console.error(`[i18n] untranslated: ${core}`);
    else try { appendFileSync(process.env.JARVIS_I18N_LOG, `${core}\n`); } catch { /* a dev aid: never fail on it */ }
  }
  return text;
}
/** `tr` without the sentence patterns: for a name that may happen to read like words (a file, a command, a window title). */
export function trExact(text, lang = current) {
  if (typeof text !== 'string' || !text.trim()) return text;
  const dict = lang === 'de' ? DE : lang === 'en' ? EN : null;
  if (!dict) return text;
  const lead = text.match(/^\s*/)[0], core = text.trim(), trail = text.slice(lead.length + core.length);
  return Object.hasOwn(dict, core) ? lead + dict[core] + trail : text;
}
export const setUiLang = (lang) => { current = ['de', 'en', 'ru'].includes(lang) ? lang : 'de'; };

/** An overlay/guide message with its fixed words in the UI language (a copy; replies from the model are left alone). */
export function localizeUi(msg) {
  if (!msg || typeof msg !== 'object') return msg;
  if (msg.kind === 'say' && typeof msg.text === 'string') return { ...msg, text: tr(msg.text) };
  if (msg.kind === 'ask') return { ...msg, ...(msg.placeholder ? { placeholder: tr(msg.placeholder) } : {}), ...(Array.isArray(msg.choices) ? { choices: msg.choices.map((c) => tr(String(c))) } : {}) };
  if (msg.kind === 'agent' && msg.e?.anim && (msg.e.anim.label || msg.e.anim.detail)) {
    const a = msg.e.anim;
    return { ...msg, e: { ...msg.e, anim: { ...a, label: tr(a.label), detail: trExact(a.detail) } } };
  }
  // A failed reply, and the step trail: its headline and why a step was skipped (the step texts are the model's own).
  if (msg.kind === 'agent' && msg.e?.type === 'error' && typeof msg.e.message === 'string') return { ...msg, e: { ...msg.e, message: tr(msg.e.message) } };
  if (msg.kind === 'agent' && msg.e?.type === 'trail') return { ...msg, e: { ...msg.e, head: tr(msg.e.head), steps: (msg.e.steps ?? []).map((s) => ({ ...s, why: tr(s.why) })) } };
  return msg;
}
