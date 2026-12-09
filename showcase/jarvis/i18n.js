// Shared live Deutsch / English / Русский language menu & translator for Onboarding, Panel, and Command Center.
// Preserves original DOM strings via WeakMap so switching languages updates live without breaking static HTML/JS tests.
(() => {
  'use strict';
  // <script data-manual>: the overlay (desktop.html) only uses jarvisT() and gets no picker and no DOM watcher.
  const manual = !!document.currentScript?.hasAttribute('data-manual');
  const KEY = 'jarvis.uiLang';
  const origText = new WeakMap();
  const lastText = new WeakMap();
  const origAttr = new WeakMap();
  const lastAttr = new WeakMap();

  const DE = {
    'Home': 'Start', 'Memory': 'Gedächtnis', 'Abilities': 'Fähigkeiten', 'Model': 'KI-Modell',
    'Appearance': 'Aussehen', 'Speaking': 'Sprache & Ton', 'Listening': 'Zuhören & Mikro',
    'Shortcuts': 'Tastenkürzel', 'General': 'Allgemein', 'Second brain': 'Second Brain', "What's new": 'Neuigkeiten',
    'Quit': 'Beenden', 'Confirm': 'Bestätigen', 'Back': 'Zurück', 'Next': 'Weiter', 'Submit': 'Absenden',
    'Skip for now': 'Erstmal überspringen', "Let's go": 'Los geht’s', 'Done': 'Fertig', 'Continue anyway': 'Trotzdem fortfahren',
    'Choose Folder': 'Ordner wählen', 'Change': 'Ändern', 'Cancel': 'Abbrechen', 'Save': 'Speichern',
    'Add': 'Hinzufügen', 'Remove': 'Entfernen', 'Connect': 'Verbinden', 'Disconnect': 'Trennen',
    'Check again': 'Erneut prüfen', 'Try me out': 'Ausprobieren', 'Refresh': 'Aktualisieren',
    'New chat': 'Neuer Chat', 'Stop': 'Stopp', 'Up to date': 'Aktuell', 'Check for updates': 'Nach Updates suchen',
    'Yes': 'Ja', 'No': 'Nein', 'Install': 'Installieren', "Don't install": 'Nicht installieren',
    // Berechtigungen, Stimme & Onboarding
    'So you can talk to me.': 'Damit du mit mir sprechen kannst.',
    'No microphone found yet. Plug one in.': 'Noch kein Mikrofon gefunden. Bitte anschließen.',
    'My voice': 'Meine Stimme',
    'Allowed': 'Erlaubt', 'Already allowed': 'Bereits erlaubt', 'Allow': 'Erlauben', 'Ready': 'Bereit',
    'Download': 'Herunterladen', 'Retry': 'Erneut versuchen', 'Checking…': 'Prüfe…',
    'Waiting for you…': 'Warte auf Freigabe…', 'Settings': 'Einstellungen', 'Open Settings': 'Einstellungen öffnen',
    'Reopen': 'Neu öffnen', 'Try again': 'Erneut testen', 'Copy details': 'Details kopieren', 'Got it!': 'Verstanden!',
    'Speech recognition': 'Spracherkennung', 'Turns your voice into text.': 'Wandelt deine Sprache in Text um.',
    'Screen recording': 'Bildschirmaufnahme', 'So I can see your screen.': 'Damit ich deinen Bildschirm sehen kann.',
    "Can't see yet. Reopen me.": 'Sehe noch nichts – bitte neu öffnen.', 'Taking one test screenshot.': 'Mache einen kurzen Test-Screenshot.',
    'Control apps': 'Programme steuern', 'Fill in forms and click for you.': 'Formulare ausfüllen und für dich klicken.',
    'Your files': 'Deine Dateien', 'Desktop, Documents, Downloads.': 'Desktop, Dokumente, Downloads.',
    'Nothing to allow here. Just one choice below.': 'Hier ist nichts freizugeben – nur eine Auswahl unten.',
    'Edit files and run commands': 'Dateien bearbeiten & Befehle ausführen',
    'Let me edit files and run commands': 'Erlaube mir, Dateien zu bearbeiten und Befehle auszuführen',
    'Off: I can look, never change.': 'Aus: Ich darf schauen, aber nichts verändern.',
    'Open Jarvis at login': 'Jarvis beim Systemstart öffnen', 'Start with your computer.': 'Automatisch mit dem PC starten.',
    'Downloading! Keep going': 'Lädt herunter! Du kannst weitergehen',
    'Click OK when it asks!': 'Klicke bei der Rückfrage auf OK!',
    'Click Allow when it asks!': 'Klicke bei der Rückfrage auf Erlauben!',
    'I live on your screen, help with your work and keep you on track. Setup takes about a minute.':
      'Ich lebe auf deinem Bildschirm, helfe bei deiner Arbeit und halte dir den Rücken frei. Die Einrichtung dauert ca. 1 Minute.',
    'My look': 'Mein Aussehen', 'Each has its own voice. Change it in Settings.': 'Jeder Look hat eine eigene Stimme (später in Einstellungen änderbar).',
    'Desktop Edition': 'Desktop-Edition', 'Unibody Finish': 'Unibody-Finish',
    'My size': 'Meine Größe', 'Cursor is a little pointer.': 'Mauszeiger ist ein kleiner Pointer.',
    'Let me help': 'Lass mich helfen', 'Only used when you ask me something.': 'Wird nur genutzt, wenn du mich etwas fragst.',
    'When you ask about your screen, screenshots and window text go to the AI you connect. Nothing goes to the developer.':
      'Wenn du nach deinem Bildschirm fragst, gehen Screenshots und Fenstertext nur an deine verbundene KI — nichts an Entwickler.',
    "I'm not a chatbot": 'Ich bin kein reiner Chatbot',
    'I see your screen, work in your apps and draw to explain. That takes a sharp AI model.':
      'Ich sehe deinen Bildschirm, bediene Programme und zeichne Erklärungen. Dafür braucht es ein starkes KI-Modell.',
    'I see your screen': 'Ich sehe deinen Bildschirm',
    'A weak model misreads it and points at the wrong spot.': 'Ein zu schwaches Modell liest den Bildschirm falsch.',
    'I work in your apps': 'Ich arbeite in deinen Programmen',
    'Many steps in a row. Small models lose track.': 'Bei langen Schrittketten verlieren kleine Modelle den Faden.',
    'I draw to explain': 'Ich zeichne direkt auf den Bildschirm',
    'Small models send broken drawings, so nothing shows.': 'Kleine Modelle liefern oft defekte Skizzen.',
    'Even the cheapest models from the big providers work well. Small and local ones mostly just chat.':
      'Schon günstige Modelle großer Anbieter arbeiten sauber. Kleine lokale Modelle eignen sich eher zum Chatten.',
    'Lite mode': 'Lite-Modus', 'For small or local models. Fewer features.': 'Für kleine oder lokale Modelle.',
    'Last used': 'Zuletzt benutzt',
    'Give me a brain': 'Gib mir ein Gehirn (KI verbinden)',
    "Sign in with an AI account you have. Using GG Coder? You're already in.": 'Mit bestehendem KI-Konto anmelden oder API-Key einfügen.',
    'Pick where your key is from, then paste it.': 'Wähle deinen Anbieter und füge den API-Key ein.',
    'Type or talk, any AI you have': 'Tippen oder sprechen — mit jeder verbundenen KI',
    'Talk out loud in real time, uses Gemini': 'Echtzeit-Sprachgespräch über Gemini Live',
    'Live talks through Gemini. Your Gemini key is connected, you\'re set.': 'Live läuft über Gemini. Dein Gemini-Key ist schon verbunden.',
    'Live talks through Gemini. Paste a Gemini API key, it is free to get.': 'Live läuft über Gemini. Füge einen kostenlosen Gemini-API-Key ein.',
    'Paste the code from your browser': 'Code aus deinem Browser einfügen',
    'API key': 'API-Schlüssel', 'Get a key': 'Schlüssel holen', 'Get a free key': 'Kostenlosen Key holen',
    'Use an API key instead': 'Stattdessen API-Key verwenden', 'Use an account sign-in instead': 'Stattdessen Konto-Anmeldung verwenden',
    'Sign in instead': 'Stattdessen anmelden', 'Downloading…': 'Lädt herunter…', 'Checking download…': 'Prüfe Download…',
    'Unpacking…': 'Entpacke…', 'Waiting… click to cancel': 'Warte… zum Abbrechen klicken',
    'Your messages, and screenshots when you ask about the screen, go to the AI provider you pick, under its privacy policy.':
      'Deine Nachrichten und angeforderte Screenshots gehen nur an den gewählten KI-Anbieter.',
    'How should I reply?': 'Wie soll ich antworten?',
    'Text shows in my bubbles. Voice also says it out loud. Change it any time in the Jarvis panel.':
      'Text erscheint immer als Sprechblase; mit Stimme spreche ich zusätzlich laut.',
    'Answers in my bubbles': 'Antworten nur in Sprechblasen', 'Voice + text': 'Stimme & Text', 'Voice is on': 'Stimme aktiv',
    'Spoken by': 'Gesprochen von', 'Voice': 'Stimme', 'Change key': 'Key ändern', 'Keep my current key': 'Aktuellen Key behalten',
    'Fish Audio API key': 'Fish Audio API-Key', 'Get a free key (affiliate link)': 'Kostenlosen Key holen',
    'Spoken replies are billed to your own Fish Audio account.': 'Sprachausgaben laufen über dein eigenes Fish Audio Konto.',
    'Spoken replies are billed to your own Google AI Studio account.': 'Sprachausgaben laufen über dein eigenes Google AI Studio Konto.',
    'Using your Gemini AI key. Use a different one': 'Nutzt deinen Gemini-AI-Key. Anderen verwenden',
    'Auto-listen': 'Autom. zuhören', 'Mic opens when I ask you something.': 'Mikro öffnet automatisch bei Rückfragen.',
    'Wake word': 'Aktivierungswort', 'Say “Hey Jarvis” to talk. Mic stays on.': 'Sag „Hey Jarvis“ zum Sprechen.',
    'In Live I talk back in real time with Gemini\'s voice. Pick the one you like.': 'Im Live-Modus antworte ich in Echtzeit mit Geminis Stimme.',
    "Here's what I can do": 'Das kann ich für dich tun', 'Watch me draw on your desktop.': 'Schau zu, wie ich direkt auf deinem Desktop zeichne.',
    'Hold and circle something to mark it.': 'Halte die Tasten und kreise etwas ein.',
    'Search the web': 'Im Web suchen', 'Answers, with where they came from.': 'Antworten direkt mit Quellenangaben.',
    'Numbers turned into charts.': 'Zahlen direkt als Diagramm.', 'Events in order, at a glance.': 'Ereignisse chronologisch im Blick.',
    'Molecules drawn from their formula.': 'Moleküle aus der Formel gezeichnet.', '3D models': '3D-Modelle', 'Little models that turn.': 'Drehbare 3D-Ansichten.',
    'Plans and lists': 'Pläne & Listen', 'To-dos that keep you on track.': 'Aufgaben, die dich auf Kurs halten.',
    'Want to see?': 'Ansehen?', 'Watch your desktop!': 'Schau auf deinen Desktop!', 'Show me again': 'Nochmal zeigen',
    'Your shortcuts': 'Deine Tastenkürzel', 'Pick your keys': 'Tasten festlegen',
    'These work from anywhere. Change them if you like.': 'Systemweite Hotkeys (jederzeit anpassbar).',
    'Talk to me': 'Mit mir sprechen', 'Hold to talk. Tap to listen hands-free.': 'Halten zum Sprechen, kurz tippen für Freisprechen.',
    'Type to me': 'Mir schreiben', 'Tap, then type.': 'Tippen, dann schreiben.',
    'Show or hide me': 'Anzeigen / Verstecken', 'Bring me back any time.': 'Holt mich jederzeit wieder her.',
    'Ask about an area': 'Bereich markieren & fragen', 'Drag a box, then ask.': 'Rahmen ziehen und direkt fragen.',
    'Your talk key': 'Deine Sprech-Taste', 'Your show key': 'Deine Einblend-Taste',
    'Ask about an area of the screen': 'Bildschirmbereich markieren & fragen',
    'Or hold': 'Oder halte', 'and talk': 'und sprich', 'Try it:': 'Probiere:', 'and say hi': 'und sag Hallo',
    'Your answer': 'Deine Antwort', 'Type your answer…': 'Deine Antwort eingeben…', 'Skip these questions': 'Fragen überspringen', 'Maybe later': 'Vielleicht später',
    'Getting to know you': 'Wir lernen uns kennen', 'Thinking': 'Denkt nach', "What I'll remember": 'Was ich mir merke',
    'Your second brain': 'Dein Second Brain (Wissens-Ordner)',
    'A folder for your notes and memory. I follow its rules and work from its files.':
      'Ein Ordner für deine Notizen und dein Langzeitgedächtnis.',
    'Create one on the Desktop': 'Neuen Ordner anlegen', 'Use an existing folder': 'Bestehenden Ordner verwenden',
    'A new folder on your Desktop': 'Neuer Ordner am Wunschort', 'An Obsidian vault or notes folder': 'Ein Obsidian Vault oder Notizordner',
    'Create in': 'Speichern in', 'Choose Location': 'Speicherort wählen', 'Folder name': 'Ordnername',
    'Create in any folder inside Home': 'Neuer Ordner in deinem Benutzerordner',
    'It has to be inside your home folder.': 'Muss in deinem Benutzerordner liegen (z. B. Dokumente, Desktop oder Jarvis).',
    'Pick a folder in it, not your whole home folder.': 'Bitte einen Unterordner wählen, nicht direkt den gesamten Benutzerordner.',
    "That's a file, not a folder.": 'Das ist eine Datei, kein Ordner.',
    'Give a folder name without slashes.': 'Bitte einen gültigen Ordnernamen ohne Schrägstriche eingeben.',
    'Where should I keep notes?': 'Wo sollen Notizen liegen?', 'Set one up later in the Jarvis panel': 'Später im Jarvis-Panel einrichten',
    'Folder': 'Ordner', 'None chosen yet': 'Noch keiner gewählt',
    'It stays on this computer. Change it any time on the Second brain page of the Jarvis panel.':
      'Bleibt komplett auf deinem PC. Jederzeit im Panel änderbar.',
    'Find me up here': 'Hier findest du mich', 'Find me in the tray': 'Finde mich im Infobereich', 'Find me down here': 'Finde mich unten rechts',
    'Always show my icon': 'Icon immer anzeigen',
    'Everything else, in the system tray': 'Alles Weitere im System-Tray (Infobereich)',
    'Everything else, in the menu bar': 'Alles Weitere in der Menüleiste',
    'I live in your menu bar. Click': 'Ich sitze oben in der Menüleiste. Klicke auf',
    'I live in the system tray. Click': 'Ich sitze im Infobereich. Klicke auf',
    'I live in the system tray, at the bottom right of your taskbar. Click': 'Ich sitze unten rechts im System-Tray neben der Uhr. Klicke auf',
    'the Jarvis icon': 'das Jarvis-Symbol', 'for chats, settings, sign-ins and this guide.': 'für Chats, Einstellungen, Konten und diese Hilfe.',
    "Don't see me? Click the ^ arrow next to the clock. To keep me in view, drag my icon onto the taskbar.":
      'Nicht sichtbar? Klicke ^ neben der Uhr und ziehe mein Icon in die Taskleiste.',
    "Don't see me? Click the": 'Nicht sichtbar? Klicke auf den', 'arrow next to the clock. To keep me in view, drag my icon onto the taskbar.': 'Pfeil neben der Uhr. Ziehe mein Icon in die Taskleiste, damit es sichtbar bleibt.',
    // Panel: Home, Memory, Abilities, Model, Appearance, Voice, Keys, General, Second Brain
    'Recent': 'Verlauf', 'Actions': 'Aktionen', 'Ask': 'Fragen', 'Mic': 'Mikrofon', 'Live call': 'Live-Gespräch', 'Show list': 'Liste zeigen', 'Start a new conversation': 'Neues Gespräch starten',
    'Nothing yet…': 'Noch nichts vorhanden…', 'Previous page': 'Vorherige Seite', 'Next page': 'Nächste Seite',
    'What I remember': 'Was ich mir merke', 'Commitments': 'Aufgaben & Zusagen', 'Get to know me': 'Kennenlernen',
    'Search what I remember': 'Erinnerungen durchsuchen', 'Forget': 'Vergessen', 'Forget everything': 'Alles vergessen', 'Drop': 'Verwerfen',
    'Skills': 'Fähigkeiten (Skills)', 'Routines': 'Routinen', 'Scheduled jobs': 'Geplante Aufgaben', 'Connections': 'Verbindungen (MCP)', 'View': 'Ansehen',
    'Accounts': 'Konten', 'Local models': 'Lokale Modelle', 'Voice mode': 'Sprach-Modus', 'Pick a model': 'Modell wählen', 'Default model': 'Standard-Modell',
    'Which AI answers you.': 'Welche KI dir antwortet.', 'Sign in to use their models.': 'Anmelden, um die Modelle zu nutzen.', 'Google accounts: switch before one runs out.': 'Google-Konten: wechseln, bevor eins leer ist.', 'One account per row: a name, then its key. Press Use on a row to switch.': 'Pro Konto: oben der Name, darunter der Schlüssel. Zum Wechseln bei einem Konto auf „Nutzen“ drücken.', 'Add an account': 'Konto hinzufügen', 'Name (e.g. Privat)': 'Name (z. B. Privat)', 'Gemini API key': 'Gemini-API-Schlüssel', 'Use': 'Nutzen',
    'Sign in on the Accounts tab first.': 'Zuerst im Tab „Konten“ anmelden.', 'Sign in': 'Anmelden', 'Signed in': 'Angemeldet', 'Sign out': 'Abmelden', 'Signing in…': 'Melde an…',
    'Add key': 'Key hinzufügen', 'Change the': 'Ändern:', 'Add a': 'Hinzufügen:',
    'Effort': 'Denktiefe', 'Off': 'Aus', 'Low': 'Niedrig', 'Medium': 'Mittel', 'High': 'Hoch', 'Extra': 'Extra', 'Max': 'Maximal', 'Ultra': 'Ultra',
    'Higher is smarter but slower.': 'Höher denkt gründlicher, braucht aber länger.', 'Much slower: answers can take a minute.': 'Deutlich langsamer: Antworten können bis zu einer Minute dauern.', "This model doesn't think.": 'Dieses Modell nutzt keinen Denk-Modus.',
    'Hybrid': 'Hybrid', 'Use hybrid models': 'Hybrid-Modelle nutzen', 'A different model for each kind of job.': 'Je nach Aufgabentyp ein eigenes Spezialmodell.',
    'Or name one: "use Opus for this".': 'Oder im Chat nennen: „nutze Opus dafür“.', 'Set all jobs to': 'Alle Aufgaben setzen auf', 'Choose…': 'Wählen…',
    'Subagents': 'Subagenten', 'Use subagents': 'Subagenten aktivieren', 'Specialists I hand background work to.': 'Spezialisten für Hintergrundaufgaben.',
    'Up to three at once. They report back.': 'Bis zu drei parallel – sie melden sich selbst zurück.', 'Hand off': 'Übergabe', 'When I ask': 'Auf Anfrage', 'On its own too': 'Auch automatisch',
    'I also hand off long jobs myself.': 'Lange Aufgaben übergebe ich auch selbständig.', 'Only when you ask for an agent.': 'Nur wenn du ausdrücklich einen Agenten anforderst.',
    'Follow hybrid': 'Hybrid-Regeln folgen', 'Backups': 'Ausweichmodelle', 'Use backup models': 'Ausweichmodelle aktivieren',
    'Up to two, tried in order.': 'Bis zu zwei Alternativen der Reihe nach.', 'Switch when a model hits its limit.': 'Wechselt automatisch bei Rate-/Quota-Limit.',
    'First backup': 'Erstes Backup', 'Second backup': 'Zweites Backup', 'None': 'Keines',
    'How I talk with you.': 'Wie ich mit dir spreche.', 'Classic': 'Klassisch', 'Live': 'Live-Voice',
    'I listen, think, then speak, one sentence at a time.': 'Hört zu, denkt nach und spricht Satz für Satz.',
    'A hands-free Gemini Live call: talk over me any time.': 'Freihand-Anruf über Gemini Live: Du kannst jederzeit ins Wort fallen.',
    'Spoken replies': 'Gesprochene Antworten', 'Replies': 'Antworten', 'Hear me as well as read me.': 'Lesen plus lautes Vorlesen.',
    'Text only': 'Nur Text', 'Voice and text': 'Stimme & Text', 'I answer in writing only.': 'Ich antworte ausschließlich schriftlich.',
    'Voice provider': 'Stimmen-Anbieter', 'Voice model': 'Stimmen-Modell', 'Gemini voice': 'Gemini-Stimme', 'Microphone': 'Mikrofon', 'Automatic': 'Automatisch',
    'More emotion. Slower, and costs more.': 'Mehr Ausdruck, etwas langsamer.', 'Natural pace. Less emotion, costs less.': 'Natürliches Sprechtempo, sparsamer.',
    'Quick. Costs less.': 'Schnell & günstig.', 'Studio quality. Costs more.': 'Studio-Qualität.',
    'Look': 'Aussehen', 'Size': 'Größe', 'Each look has its own name and voice.': 'Jeder Charakter hat eigenen Namen & Stimme.', 'How big I am on your screen.': 'Wie groß ich auf dem Desktop bin.',
    'My full size.': 'Volle Größe.', 'Half my size, so I take less of your screen.': 'Halbe Größe – spart Bildschirmplatz.', 'I become a little arrow pointer, like your cursor.': 'Kleiner Pfeilzeiger neben deinem Cursor.',
    'Speaking': 'Sprechen', 'Voice control': 'Sprachsteuerung', 'Talking': 'Sprechen', 'Hands-free': 'Freisprechen',
    'Speak instead of typing.': 'Sprechen statt Tippen.', 'When the mic opens without a key.': 'Wann sich das Mikro automatisch öffnet.',
    'Speak in': 'Sprich in', 'The language you talk to me in.': 'Die Sprache, in der du mit mir sprichst.', 'Language I speak': 'Sprache der Erkennung',
    'Mute Mac while talking': 'Systemton beim Sprechen stummschalten', 'Other sounds go quiet while you talk': 'Andere Töne werden beim Sprechen leiser.',
    'After every reply': 'Nach jeder Antwort', 'Mic opens after every spoken reply.': 'Mikro öffnet sich nach jeder Sprachantwort.', 'Not just questions, so you can keep talking.': 'Nicht nur bei Fragen, damit ihr flüssig weitersprecht.',
    'Mic waits for you': 'Wartezeit aufs Mikro', 'Listen after reminders': 'Nach Erinnerungen zuhören',
    'Mic opens after a reminder, so you can say “snooze 10 minutes”.': 'Mikro öffnet nach Erinnerungen für direkte Befehle.',
    'Wake word name': 'Aktivierungswort-Name', 'Change the wake word name': 'Aktivierungswort ändern',
    'Other keys': 'Weitere Tasten', 'Talk keys': 'Sprech-Tasten', 'Type-to-ask keys': 'Tippen-Tasten',
    'Hold two keys to talk. Tap them to talk hands-free.': 'Halten zum Sprechen; kurz tippen für Freisprechen.',
    'Tap two keys together to open a text box by the cursor.': 'Beide Tasten tippen für das Eingabefeld am Cursor.',
    'Press Change, then the new keys. Esc cancels.': 'Auf Ändern klicken, neue Tasten drücken (Esc bricht ab).', 'Press the new keys…': 'Neue Tasten drücken…',
    'Where I appear': 'Wo ich erscheine', 'Beside the cursor': 'Neben dem Mauszeiger', 'Beside your cursor, or from the top of the screen.': 'Am Mauszeiger oder oben am Bildschirm.',
    'Game mode': 'Spiel-Modus', 'In a fullscreen game, I move to a panel at the edge of the screen.': 'In Vollbild-Spielen weiche ich dezent an den Rand aus.',
    'Help': 'Hilfe & Diagnose', 'Save diagnostics': 'Diagnose speichern', 'Setup guide': 'Einrichtungs-Guide', 'Show logs': 'Logs öffnen', 'Copy last error': 'Letzten Fehler kopieren',
    'Save a diagnostics file to send when something goes wrong': 'Erstellt eine lokale Diagnose-Logdatei (Keys bereinigt).',
    'Open at login': 'Beim Windows-Start öffnen', 'What I may do, and when I start.': 'Was ich tun darf und wann ich starte.',
    'Sound effects': 'Sound-Effekte', 'Thinking background music': 'Hintergrundmusik beim Denken', 'Plays a subtle sci-fi melody for a few seconds while thinking and ducks underneath speech.': 'Spielt beim Nachdenken kurz eine dezente Sci-Fi-Melodie und wird beim Sprechen automatisch leiser.', 'Show reply text bubbles': 'Antworttext auf dem Bildschirm anzeigen', 'Shows what I answer as a floating text card beside me. Turn off to hear answers by voice only without text popups.': 'Zeigt meine Antworten zusätzlich als Textkarte neben mir an. Ausschalten, um Antworten nur zu hören ohne Textfenster.', 'Allow file edits and commands': 'Dateien bearbeiten & Befehle erlauben', 'Change files and run commands': 'Dateien ändern und Shell-Befehle ausführen',
    'Skip Allow prompts': 'Bestätigungen überspringen', 'Go ahead without asking first. Blocked steps stay blocked.': 'Ohne Rückfrage ausführen (hart Gesperrtes bleibt blockiert).',
    'Learn skills': 'Fähigkeiten lernen', 'After a long task that worked, I keep the how-to for next time.': 'Merkt sich funktionierende Mehr-Schritt-Abläufe als Skill.',
    'Sync memory': 'Gedächtnis synchronisieren', 'Share reminders and memory with your other computer': 'Teilt verschlüsselt Erinnerungen & Fakten mit deinen PCs.',
    'New one': 'Neu anlegen', 'Create a New One': 'Neues Second Brain erstellen', 'Create a new one': 'Neues erstellen', 'Parent folder': 'Übergeordneter Ordner',
    'Locations': 'Speicherorte', 'Default': 'Standard', 'Cursor': 'Mauszeiger', 'Connected': 'Verbunden',
    'In use': 'Aktiv', 'Will create': 'Wird erstellt', 'will create': 'wird erstellt',
    'Raw evidence': 'Rohdaten (_raw)', 'Unedited proof: I read it, never change it': 'Unveränderte Belege: nur lesen, niemals ändern',
    'Context (wiki)': 'Kontext-Wiki (_context)', 'Summarised memory, words only': 'Zusammengefasstes Wissen in Klartext',
    'Agents folder': 'Agenten-Ordner (.agents)', "Its skills/ folder is listed beside your skills": 'Sein skills/-Ordner wird schreibgeschützt eingebunden',
    'Not connected yet': 'Noch nicht verbunden', 'No apps connected yet.': 'Noch keine Apps verbunden.', 'Connect an app': 'App verbinden',
    'Apps like Linear and Notion I can use for you.': 'Verbundene Dienste (MCP), die Jarvis nutzen darf.',
    'Morning briefing': 'Morgen-Briefing', 'The first time you talk to me each day, I start with what’s due.': 'Startet beim ersten Gespräch des Tages mit deinen fälligen Terminen.',
    'No scheduled jobs yet.': 'Noch keine geplanten Aufgaben.', 'Run now': 'Jetzt ausführen',
    'Needs a key': 'Benötigt API-Key', 'Shared with the Model page': 'Geteilt mit KI-Modell-Seite',
    'Needed for spoken replies': 'Für Sprachausgabe nötig', 'Checking the key…': 'Prüfe Key…',
    'Another server': 'Anderer Server', 'Add server': 'Server hinzufügen', 'Add a server': 'Server hinzufügen', 'Cancel adding a server': 'Abbrechen',
    'Server name': 'Server-Name', 'Name': 'Name', 'Server address': 'Server-Adresse', 'API key (optional)': 'API-Key (optional)',
    'Its models can see images': 'Modelle erkennen Bilder (Vision)', "Most servers don't say, so tell me.": 'Die meisten Server melden das nicht automatisch.',
    'Language & Personality': 'Ausgabesprache & Persönlichkeit',
    'Output language for texts/files and Jarvis character tone.': 'Sprache für Textausgaben/Dateien sowie Charakter-Tonfall von Jarvis.',
    'Text & file output language': 'Text- & Dateierstellungssprache',
    'Personality & behavior': 'Persönlichkeit & Verhalten',
    'Auto (match user)': 'Auto (wie Eingabe)', 'Reset': 'Zurücksetzen', 'Saved.': 'Gespeichert.',
    '1-Click Workflows': '1-Klick-Workflows', '+ New project': '+ Neues Projekt',
    'Research': 'Recherchieren', 'Build app': 'App bauen', 'Website': 'Webseite',
    'Plan': 'Planen', 'Project graph': 'Projekt-Graph',
    'Skill profile ▾': 'Skill-Profil ▾', '⚡ Skill profile ▾': '⚡ Skill-Profil ▾',
    'Connectors': 'Konnektoren', 'Brain': 'Gehirn', 'Data Access': 'Datenzugriffe',
    '◉ Connectors': '◉ Konnektoren', '◈ Brain': '◈ Gehirn', '▤ Data Access': '▤ Datenzugriffe',
    'Desktop Live-Wallpaper': 'Desktop Live-Hintergrund',
    'Desktop HUD without live background': 'Desktop-HUD ohne Live-Hintergrund',
    'Shows the Jarvis HUD (status, background agents, what Jarvis is doing) on your normal desktop when the live wallpaper is off.': 'Zeigt das Jarvis-HUD (Status, Hintergrund-Agenten, was Jarvis gerade macht) auf deinem normalen Desktop, wenn der Live-Hintergrund aus ist.',
    'Always stays on your Windows desktop even on Win+D and dodges icons automatically.': 'Bleibt auch bei Win+D dauerhaft unter deinen Desktop-Icons und weicht ihnen automatisch aus.',
    'Hi, I\'m Projekt Jarvis KI-Hub (v0.8 Gemini).': 'Hi, ich bin Projekt Jarvis KI-Hub (v0.8 Gemini).',
    'Quota': 'Limit', 'Not out yet': 'Noch nicht verfügbar', 'Quit Jarvis': 'Jarvis beenden', 'Confirm: quit Jarvis': 'Bestätigen: Jarvis beenden',
    'Coding and commands': 'Programmieren & Befehle', 'Computer use': 'Bildschirm-Steuerung', 'Web research': 'Web-Recherche', 'Background agents': 'Hintergrund-Agenten',
    'Send': 'Senden', 'Continue': 'Weiter', 'Got it': 'Verstanden', 'Kanban Board': 'Kanban-Board',
    'Plugins & Skills': 'Plugins & Skills', 'Install': 'Installieren',
    'Getting to know you': 'Ich lerne dich kennen', 'Maybe later': 'Vielleicht später',
    'No problem. Get to Know Me is in the Jarvis panel any time.': 'Kein Problem. „Kennenlernen“ findest du jederzeit im Jarvis-Panel.',
    'I need a brain first': 'Ich brauche zuerst ein KI-Modell',
    'Connect an AI account in the Jarvis panel, then try Get to Know Me again.': 'Verbinde zuerst ein KI-Konto oder lokales Modell im Panel und starte „Kennenlernen“ erneut.',
    "That didn't work": 'Das hat nicht geklappt',
    "I couldn't reach the AI. Try Get to Know Me from the Jarvis panel in a moment.": 'Ich konnte die KI nicht erreichen. Probier „Kennenlernen“ gleich im Panel erneut (bei Gemini-Limit hilft ein Wechsel auf das lokale Modell).',
    'Tell me more?': 'Erzähl mir mehr?', 'Nice to meet you': 'Schön, dich kennenzulernen',
    'Waiting for AI response… (or Skip below)': 'Warte auf KI-Antwort… (oder unten überspringen)',
    'Welcome': 'Willkommen', 'About you': 'Über dich', 'Find me': 'Finde mich', 'Second Brain': 'Second Brain',
    "I'm not a chatbot": 'Ich bin kein normaler Chatbot',
    "Here's what I can do": 'Was ich für dich tun kann',
    "What I'll remember": 'Was ich mir merke',
    "Sign in with an AI account you have. Using GG Coder? You're already in.": 'Melde dich mit deinem KI-Konto an – oder verbinde im Panel direkt dein lokales Modell.',
    'Live talks through Gemini. Your Gemini key is connected, you\'re set.': 'Live spricht direkt über Gemini. Dein Gemini-Key ist verbunden – alles bereit.',
    'Your desktop doesn\'t let apps grab keys, so add each as a custom shortcut in its keyboard settings (GNOME: Settings › Keyboard; KDE: System Settings › Shortcuts).': 'Dein Desktop erlaubt kein globales Abfangen – füge jedes Kürzel in den Systemeinstellungen hinzu.',
    "Don't see me? Click the": 'Siehst du mich nicht? Klicke auf den',
    'arrow next to the clock. To keep me in view, drag my icon onto the taskbar.': '-Pfeil neben der Uhr. Ziehe mein Icon auf die Taskleiste, damit ich sichtbar bleibe.',
    'No tray on your desktop? On GNOME, add the': 'Kein Tray-Bereich sichtbar? Installiere unter GNOME die Erweiterung',
    'extension. Or just open Jarvis again from your apps: that opens my panel.': 'oder starte Jarvis erneut über dein App-Menü, um das Panel zu öffnen.',
    'Wait…': 'Moment…', 'Waiting': 'Wartet', 'Copy': 'Kopieren', 'Copied': 'Kopiert', 'Clear': 'Zurücksetzen',
    'Nice!': 'Klasse!', 'Perfect.': 'Perfekt.', 'Yes!': 'Ja!', 'Super': 'Super!', 'Okay, stopped.': 'Alles klar, gestoppt.',
    'Ooh, a brain!': 'Stark, ein KI-Modell!', 'Ooh, real-time talk!': 'Oh, Echtzeit-Gespräch!', 'Classic it is': 'Klassik ist aktiv',
    'Claude takes a minute': 'Claude braucht einen Moment', "Sign in there. I'll wait!": 'Melde dich dort an – ich warte!',
    'Took too long. Try again?': 'Hat zu lange gedauert. Nochmal versuchen?', 'Hmm. Try again?': 'Hmm. Nochmal versuchen?',
    "That didn't work. Try again.": 'Das hat nicht geklappt. Nochmal versuchen.', 'Already connected!': 'Bereits verbunden!',
    'Classic or Live?': 'Klassik oder Live?', "I'll listen right after.": 'Danach höre ich sofort zu.',
    'Just say hey!': 'Sag einfach Hey!', 'Light and quick!': 'Leicht und schnell!', 'Copy it, then paste here': 'Kopieren und hier einfügen',
    'Pick my voice!': 'Wähl meine Stimme!', 'Should I talk out loud?': 'Soll ich laut sprechen?',
    'Said out loud too': 'Auch laut vorgesprochen', 'Text it is!': 'Dann per Text!', 'Voice it is!': 'Dann mit Stimme!',
    'Checking VoiceStudio…': 'Prüfe VoiceStudio…', "VoiceStudio isn't available.": 'VoiceStudio ist nicht verfügbar.',
    'Needs VoiceStudio open': 'VoiceStudio muss geöffnet sein', 'Check VoiceStudio again': 'VoiceStudio erneut prüfen',
    'VoiceStudio voice': 'VoiceStudio-Stimme', 'Engine default': 'Engine-Standard',
    'Download': 'Herunterladen', 'Voice download': 'Stimm-Download', 'Allowed': 'Erlaubt',
    "Can't see yet. Reopen me.": 'Sehe noch nichts – bitte neu öffnen.', 'Open System Settings?': 'Systemeinstellungen öffnen?',
    'Drag me into the list!': 'Zieh mich in die Liste!', 'Switch me on, then Reopen': 'Schalte mich ein und öffne mich neu',
    'Be right back!': 'Bin gleich zurück!', 'Switch on Jarvis': 'Jarvis einschalten', 'Switch Jarvis on!': 'Schalte Jarvis ein!',
    'Turn on desktop apps!': 'Desktop-Apps aktivieren!', "I'll be careful!": 'Ich passe auf!', 'See you every morning!': 'Bis jeden Morgen!',
    'Switched me on? Hit Reopen': 'Eingeschaltet? Klick auf Neu öffnen', 'Already sorted!': 'Alles erledigt!',
    'Unblock the mic': 'Mikrofon freigeben', 'Grab my voice!': 'Stimme laden!', 'Just one to allow': 'Nur noch eins erlauben',
    'Tap Allow on each one': 'Erlaube bitte jeden Punkt', 'Switch me on under Other system tray icons': 'Aktiviere mich unter „Ausgeblendete Symbole“ im Tray',
    'Listening…': 'Höre zu…', 'I saw your circle!': 'Kreis erkannt!', 'Now try circling!': 'Kreise jetzt etwas ein!',
    'I heard you!': 'Ich habe dich gehört!', 'I need the Microphone (step 2) to hear you.': 'Für die Spracheingabe brauche ich das Mikrofon (Schritt 2).',
    "Didn't catch that. Try again?": 'Nicht verstanden. Nochmal?', 'Something went wrong. Try again?': 'Etwas lief schief. Nochmal?',
    "I can’t hear you yet": 'Ich höre dich noch nicht', 'Again?': 'Nochmal?', 'Try talking to me!': 'Sprich einfach mit mir!',
    'Press your talk key, talk, then press it again (or pause) to send.': 'Sprechtaste drücken, sprechen und zum Senden nochmal drücken (oder kurz pausieren).',
    'Pick keys for these, and they work from anywhere.': 'Lege Tasten fest – sie funktionieren überall auf dem PC.',
    'Press keys…': 'Tasten drücken…', 'Press your new combo': 'Neue Kombination drücken', 'Tap, tap.': 'Tipp, tipp.', 'Ooh, fancy.': 'Oh, schick!',
    'Ask me': 'Frag mich', 'Your list': 'Deine Liste', 'My panel': 'Mein Panel', 'This panel': 'Dieses Panel',
    'Talk': 'Sprechen', 'Highlight': 'Markieren', 'Graphs': 'Diagramme', 'Timelines': 'Zeitstrahlen', 'Science': 'Wissenschaft',
    'All drawn.': 'Alles gezeichnet.', "That's a taste!": 'Ein kleiner Vorgeschmack!', "Hmm, that didn't draw.": 'Zeichnen fehlgeschlagen.',
    "I couldn't draw just now.": 'Konnte gerade nicht zeichnen.', 'Shown': 'Gezeigt', 'Drawing': 'Zeichnet', 'Drawing…': 'Zeichnet…',
    'Press to talk to me, again to send': 'Zum Sprechen drücken, erneut drücken zum Senden',
    'Hold to talk to me. Circle something to mark it': 'Gedrückt halten zum Sprechen. Einkreisen zum Markieren.',
    'Hold to talk to me': 'Gedrückt halten zum Sprechen', 'Tap, then type to me': 'Tippen und direkt schreiben',
    'Full size!': 'Volle Größe!', 'Fun size!': 'Kompakt!', 'Tiny pointer me!': 'Mini-Zeiger!', 'Hi there!': 'Hallo!',
    'I need a good brain!': 'Ich brauche ein gutes KI-Modell!', 'this computer': 'dieser PC', 'this PC': 'dieser PC',
    'Desktop': 'Desktop', 'Root': 'Stammordner', 'Projects': 'Projekte', 'Found': 'Gefunden', 'Missing': 'Fehlt', 'Not made': 'Nicht erstellt',
    'Auto': 'Automatisch', 'How it starts': 'Startverhalten', 'How to start': 'Startoptionen', 'Choose a folder': 'Ordner wählen',
    'Choose folder…': 'Ordner wählen…', 'Choose your second brain folder': 'Second-Brain-Ordner wählen',
    'Choose where to make your second brain': 'Speicherort für Second Brain wählen',
    'Choose a parent folder and a name': 'Übergeordneten Ordner & Namen wählen',
    'Name of the new second brain folder': 'Name des neuen Second-Brain-Ordners',
    'Stop using the second brain folder': 'Second-Brain-Ordner nicht mehr verwenden',
    'A folder of your notes I work from: its rules, files and skills.': 'Ein Notizordner als Wissensbasis mit Regeln, Dateien und Skills.',
    'None found in the root. I look again at each new chat.': 'Nichts im Stammordner gefunden. Ich suche bei jedem neuen Chat erneut.',
    'Everything beside your cursor, as usual.': 'Wie gewohnt alles direkt neben dem Mauszeiger.',
    'Everything in the notch, widening sideways.': 'Kompakt in der Notch-Leiste oben.',
    'Everything in a capsule that drops from the notch.': 'Als schwebende Kapsel unterhalb der Notch.',
    'Everything in a capsule at the top of the screen.': 'Als Kapsel am oberen Bildschirmrand.',
    'Capsule': 'Kapsel', 'Notch': 'Notch', 'Set up': 'Einrichten', 'Set up memory sync': 'Speicher-Sync einrichten',
    'Sync anyway': 'Trotzdem synchronisieren', 'Stop syncing memory': 'Speicher-Sync stoppen',
    'Needs sign-in': 'Anmeldung nötig', 'Connecting…': 'Verbindet…', 'no answer': 'keine Antwort',
    'Pause': 'Pausieren', 'Resume': 'Fortsetzen', 'Edit': 'Bearbeiten', 'Use another': 'Anderes wählen',
    'How much it speaks': 'Sprechumfang', 'Short': 'Kurz', 'Everything': 'Alles',
    'Include Todoist': 'Todoist einbeziehen', 'Focus block running': 'Fokusblock aktiv', 'Focus distractions': 'Fokus-Ablenkungen',
    'Stop the focus block': 'Fokusblock beenden', 'Edit the distraction list': 'Ablenkungsliste bearbeiten',
    'Things I do on my own through the day.': 'Dinge, die ich selbstständig über den Tag erledige.',
    'Work an agent does for you at set times. Ask me to schedule one.': 'Geplante Agenten-Aufgaben zu festen Zeiten.',
    'Checking for updates': 'Suche nach Updates', 'Updating…': 'Aktualisiere…', 'Updates off': 'Updates deaktiviert',
    'Updates are off in this build': 'Updates sind in diesem Build deaktiviert',
    "Couldn't check for updates": 'Update-Prüfung fehlgeschlagen', "Couldn't check for updates.": 'Update-Prüfung fehlgeschlagen.',
    "Couldn't check for updates. Check again": 'Update-Prüfung fehlgeschlagen. Erneut prüfen',
    'This model doesn\'t think.': 'Dieses Modell nutzt kein Thinking.',
    'Or name one: "use Opus for this".': 'Oder nenne eines direkt, z. B. „nutze Opus dafür“.',
    'Codex (headless)': 'Codex (Headless)', 'not checked yet.': 'noch nicht geprüft.',
    'Voice input isn’t available on this computer.': 'Spracheingabe ist auf diesem PC nicht verfügbar.',
    'Needs Voice control on': 'Erfordert aktivierte Sprachsteuerung', 'The download failed': 'Download fehlgeschlagen',
    'Press your talk shortcut to talk': 'Sprech-Kürzel drücken zum Reden', 'Retry the download': 'Download wiederholen',
    'At your service.': 'Zu Diensten.', 'Oh, good. A new test subject.': 'Oh, schön. Eine neue Testperson.',
    'No strings. Shall we begin?': 'Ganz unkompliziert. Wollen wir anfangen?',
    'Hey, nice to meet you!': 'Hey, schön dich kennenzulernen!', "Alright, let's do this.": 'Alles klar, legen wir los.',
    'Shall we get to work?': 'Wollen wir an die Arbeit gehen?', 'Nothing here yet.': 'Hier gibt es noch nichts.', 'In this update.': 'In diesem Update.',
    'Save': 'Speichern', 'Create': 'Erstellen', 'Clear': 'Entfernen', 'Use an existing folder': 'Vorhandenen Ordner nutzen', 'Create a new one': 'Neuen Ordner erstellen',
    'Local-only': 'Nur lokal', 'Already chosen': 'Bereits gewählt', 'Research': 'Recherchen', 'Projects': 'Projekte',
    'Updates off': 'Updates deaktiviert', 'Open the download page for Jarvis': 'Download-Seite öffnen', 'Install': 'Installieren',
    'Desktop Edition': 'Desktop-Edition', 'Unibody Finish': 'Unibody-Finish', 'Space Black': 'Space Black', 'Titan Natur': 'Titan Natur',
    "Hi, I'm Jarvis.": 'Hi, ich bin Jarvis (Projekt Jarvis KI-Hub v0.8 Gemini).',
  };

  const RU = {
    'Home': 'Главная', 'Memory': 'Память', 'Abilities': 'Навыки', 'Model': 'Модель ИИ',
    'Appearance': 'Внешний вид', 'Speaking': 'Речь и голос', 'Listening': 'Микрофон',
    'Shortcuts': 'Клавиши', 'General': 'Общие', 'Second brain': 'Второй мозг', "What's new": 'Новое',
    'Quit': 'Выход', 'Confirm': 'Подтвердить', 'Back': 'Назад', 'Next': 'Далее', 'Submit': 'Отправить',
    'Skip for now': 'Пропустить', "Let's go": 'Поехали', 'Done': 'Готово', 'Continue anyway': 'Продолжить всё равно',
    'Choose Folder': 'Выбрать папку', 'Change': 'Изменить', 'Cancel': 'Отмена', 'Save': 'Сохранить',
    'Add': 'Добавить', 'Remove': 'Удалить', 'Connect': 'Подключить', 'Disconnect': 'Отключить',
    'Check again': 'Проверить снова', 'Try me out': 'Проверить', 'Refresh': 'Обновить',
    'New chat': 'Новый чат', 'Stop': 'Стоп', 'Up to date': 'Актуально', 'Check for updates': 'Проверить обновления',
    'Yes': 'Да', 'No': 'Нет', 'Install': 'Установить', "Don't install": 'Не устанавливать',
    'So you can talk to me.': 'Чтобы вы могли говорить со мной.',
    'No microphone found yet. Plug one in.': 'Микрофон не найден. Подключите его.',
    'My voice': 'Мой голос', 'Allowed': 'Разрешено', 'Already allowed': 'Уже разрешено', 'Allow': 'Разрешить', 'Ready': 'Готово',
    'Download': 'Скачать', 'Retry': 'Повторить', 'Checking…': 'Проверка…', 'Waiting for you…': 'Ожидание…',
    'Settings': 'Настройки', 'Open Settings': 'Открыть настройки', 'Reopen': 'Открыть снова', 'Try again': 'Попробовать снова',
    'Edit files and run commands': 'Изменять файлы и запускать команды',
    'Let me edit files and run commands': 'Разрешить изменять файлы и выполнять команды',
    'Off: I can look, never change.': 'Выкл.: я только смотрю и ничего не меняю.',
    'Open Jarvis at login': 'Запускать Jarvis при входе', 'Start with your computer.': 'Запускаться вместе с ПК.',
    'Nothing to allow here. Just one choice below.': 'Здесь ничего не требуется — выберите только ниже.',
    'I live on your screen, help with your work and keep you on track. Setup takes about a minute.':
      'Я живу на вашем экране, помогаю в работе и держу всё под контролем. Настройка займёт минуту.',
    'My look': 'Мой облик', 'Each has its own voice. Change it in Settings.': 'У каждого образа свой голос (можно сменить в настройках).',
    'Desktop Edition': 'Версия для ПК', 'Unibody Finish': 'Отделка Unibody',
    // the edition and integrations steps are written in German
    'Integrationen': 'Интеграции', 'Integrationen & Steuerung': 'Интеграции и управление',
    'Wähle beim Einrichten dein Design — oder später umschaltbar.': 'Выберите дизайн при настройке — или переключите позже.',
    'CNC-Aluminium Gehäusefarbe.': 'Цвет алюминиевого корпуса с ЧПУ.',
    'Wähle direkt beim Einrichten, ob Google Drive, Kalender, Browser & Windows-Steuerung sofort aktiv sein sollen.':
      'Выберите при настройке, должны ли Google Drive, Календарь, браузер и управление Windows быть активны сразу.',
    'Optionale Integrationen lassen sich jederzeit im Jarvis Panel unter Fähigkeiten → Konnektoren ändern.':
      'Дополнительные интеграции можно изменить в любой момент в панели Jarvis: Навыки → Коннекторы.',
    'My size': 'Размер', 'Cursor is a little pointer.': 'Курсор — компактный указатель.',
    'Let me help': 'Разрешения', 'Only used when you ask me something.': 'Используется только по вашему запросу.',
    'When you ask about your screen, screenshots and window text go to the AI you connect. Nothing goes to the developer.':
      'Когда вы спрашиваете об экране, снимки и текст окна передаются только выбранному ИИ.',
    "I'm not a chatbot": 'Я не просто чат-бот',
    'I see your screen, work in your apps and draw to explain. That takes a sharp AI model.':
      'Я вижу экран, работаю в программах и рисую подсказки. Для этого нужна сильная модель ИИ.',
    'I see your screen': 'Я вижу экран', 'A weak model misreads it and points at the wrong spot.': 'Слабая модель может ошибаться на экране.',
    'I work in your apps': 'Я работаю в программах', 'Many steps in a row. Small models lose track.': 'В длинных цепочках шагов малые модели теряются.',
    'I draw to explain': 'Я рисую на экране', 'Small models send broken drawings, so nothing shows.': 'Малые модели часто портят схемы.',
    'Even the cheapest models from the big providers work well. Small and local ones mostly just chat.':
      'Даже недорогие модели крупных провайдеров работают отлично. Локальные хороши для простого общения.',
    'Lite mode': 'Лёгкий режим', 'For small or local models. Fewer features.': 'Для небольших или локальных моделей.',
    'Give me a brain': 'Подключите ИИ (мозг)',
    "Sign in with an AI account you have. Using GG Coder? You're already in.": 'Войдите в аккаунт ИИ или вставьте API-ключ.',
    'Paste the code from your browser': 'Вставьте код из браузера',
    'API key': 'API-ключ', 'Get a key': 'Получить ключ', 'Get a free key': 'Бесплатный ключ',
    'Use an API key instead': 'Использовать API-ключ', 'Use an account sign-in instead': 'Войти через аккаунт', 'Sign in instead': 'Войти через аккаунт',
    'Your messages, and screenshots when you ask about the screen, go to the AI provider you pick, under its privacy policy.':
      'Ваши сообщения и скриншоты отправляются только выбранному провайдеру ИИ.',
    'How should I reply?': 'Как мне отвечать?',
    'Text shows in my bubbles. Voice also says it out loud. Change it any time in the Jarvis panel.':
      'Текст всегда виден в окне; с голосом я также озвучиваю ответы.',
    'Spoken by': 'Озвучка', 'Voice': 'Голос', 'Change key': 'Сменить ключ',
    'Auto-listen': 'Авто-прослушивание', 'Mic opens when I ask you something.': 'Микрофон открывается после вопроса.',
    'Wake word': 'Ключевая фраза', 'Say “Hey Jarvis” to talk. Mic stays on.': 'Скажите «Hey Jarvis», чтобы начать говорить.',
    "Here's what I can do": 'Что я умею', 'Watch me draw on your desktop.': 'Смотрите, как я рисую прямо на рабочем столе.',
    'Your shortcuts': 'Горячие клавиши', 'Pick your keys': 'Выбор клавиш', 'These work from anywhere. Change them if you like.': 'Работают в любом окне и легко меняются.',
    'Talk to me': 'Говорить со мной', 'Hold to talk. Tap to listen hands-free.': 'Удерживайте для речи или нажмите для свободных рук.',
    'Type to me': 'Написать мне', 'Tap, then type.': 'Нажмите и печатайте.',
    'Show or hide me': 'Показать / скрыть', 'Bring me back any time.': 'Вызывает меня в любой момент.',
    'Ask about an area': 'Спросить об области', 'Drag a box, then ask.': 'Выделите рамкой и задайте вопрос.',
    'Getting to know you': 'Знакомство', 'Thinking': 'Думаю…', "What I'll remember": 'Что я запомню',
    'Your second brain': 'Ваш Второй мозг',
    'A folder for your notes and memory. I follow its rules and work from its files.':
      'Папка для заметок и долговременной памяти.',
    'Create one on the Desktop': 'Создать новую папку', 'Use an existing folder': 'Использовать готовую папку',
    'Skip for now': 'Пропустить пока', 'A new folder on your Desktop': 'Новая папка в выбранном месте',
    'An Obsidian vault or notes folder': 'Хранилище Obsidian или папка заметок', 'Set one up later in the Jarvis panel': 'Настроить позже в панели Jarvis',
    'Create in': 'Создать в', 'Choose Location': 'Выбрать папку', 'Folder name': 'Имя папки',
    'Create in any folder inside Home': 'Новая папка в домашней директории',
    'It has to be inside your home folder.': 'Папка должна находиться внутри домашнего каталога пользователя.',
    'Folder': 'Папка', 'None chosen yet': 'Пока не выбрана',
    'It stays on this computer. Change it any time on the Second brain page of the Jarvis panel.':
      'Всё остаётся на этом компьютере. Можно изменить в панели Jarvis.',
    'Find me up here': 'Где меня найти', 'Find me in the tray': 'Найдите меня в трее', 'Find me down here': 'Найдите меня внизу справа',
    'Always show my icon': 'Всегда показывать значок',
    'Recent': 'Недавние', 'Actions': 'Действия', 'Ask': 'Спросить', 'Mic': 'Микрофон', 'Live call': 'Live-звонок', 'Show list': 'Список', 'Start a new conversation': 'Новый диалог',
    'What I remember': 'Что я помню', 'Commitments': 'Задачи и обещания', 'Get to know me': 'Познакомиться',
    'Forget': 'Забыть', 'Forget everything': 'Забыть всё', 'Drop': 'Убрать',
    'Skills': 'Навыки', 'Routines': 'Рутины', 'Scheduled jobs': 'Расписание', 'Connections': 'Подключения (MCP)',
    'Accounts': 'Аккаунты', 'Local models': 'Локальные модели', 'Voice mode': 'Голосовой режим', 'Pick a model': 'Выбор модели', 'Default model': 'Основная модель',
    'How I talk with you.': 'Как я общаюсь с вами.', 'Classic': 'Обычный', 'Live': 'Live-голос',
    'Spoken replies': 'Голосовые ответы', 'Replies': 'Ответы', 'Text only': 'Только текст', 'Voice and text': 'Голос и текст',
    'Voice provider': 'Провайдер голоса', 'Voice model': 'Модель голоса', 'Gemini voice': 'Голос Gemini', 'Microphone': 'Микрофон',
    'Automatic': 'Авто', 'Voice control': 'Голосовое управление', 'Talking': 'Речь', 'Hands-free': 'Без рук',
    'Other keys': 'Другие клавиши', 'Where I appear': 'Где отображать', 'Help': 'Помощь',
    'Save diagnostics': 'Сохранить диагностику', 'Open at login': 'Запускать при входе',
    'New one': 'Создать новый', 'Create a New One': 'Создать новый Второй мозг', 'Create a new one': 'Создать новый', 'Parent folder': 'Родительская папка',
    'Locations': 'Пути', 'Default': 'По умолчанию', 'Cursor': 'Курсор', 'Connected': 'Подключено',
    'Allow file edits and commands': 'Разрешить правку файлов и команды', 'Skip Allow prompts': 'Пропускать подтверждения',
    'Needs a key': 'Нужен ключ', 'Another server': 'Другой сервер', 'Add server': 'Добавить сервер', 'Add a server': 'Добавить сервер',
    'Language & Personality': 'Язык вывода и характер',
    'Output language for texts/files and Jarvis character tone.': 'Язык ответов/файлов и стиль общения Jarvis.',
    'Text & file output language': 'Язык текстов и файлов',
    'Personality & behavior': 'Характер и поведение',
    'Auto (match user)': 'Авто (как запрос)', 'Reset': 'Сбросить', 'Saved.': 'Сохранено.',
    '1-Click Workflows': 'Сценарии в 1 клик', '+ New project': '+ Новый проект',
    'Research': 'Поиск и обзор', 'Build app': 'Создать App', 'Website': 'Веб-сайт',
    'Plan': 'План', 'Project graph': 'Граф проекта',
    'Skill profile ▾': 'Профиль навыков ▾', '⚡ Skill profile ▾': '⚡ Профиль навыков ▾',
    'Connectors': 'Коннекторы', 'Brain': 'Мозг', 'Data Access': 'Доступ к данным',
    '◉ Connectors': '◉ Коннекторы', '◈ Brain': '◈ Мозг', '▤ Data Access': '▤ Доступ к данным',
    'Desktop Live-Wallpaper': 'Живые обои рабочего стола',
    'Always stays on your Windows desktop even on Win+D and dodges icons automatically.': 'Всегда остаются на рабочем столе даже при Win+D и автоматически обходят значки.',
    'Hi, I\'m Projekt Jarvis KI-Hub (v0.8 Gemini).': 'Привет! Я Projekt Jarvis KI-Hub (v0.8 Gemini).',
    'Hi, ich bin Projekt Jarvis KI-Hub (v0.8 Gemini).': 'Привет! Я Projekt Jarvis KI-Hub (v0.8 Gemini).',
    'Radiale Graph-Welt': 'Граф ИИ-агентов', '◎ Graph-Welt': '◎ Граф агентов', 'Kanban-Board & Verify-Gate': 'Канбан-доска и проверка',
    'Knoten-Inspektor': 'Инспектор узла', 'Knoten im Graphen anklicken.': 'Нажмите на узел графа.',
    'A2A Bus: Bereit': 'Шина A2A: готова',
    'Send': 'Отправить', 'Continue': 'Продолжить', 'Got it': 'Понятно', 'Kanban Board': 'Канбан-доска',
    'Getting to know you': 'Знакомство с вами', 'Maybe later': 'Может, позже',
    'No problem. Get to Know Me is in the Jarvis panel any time.': 'Без проблем. Раздел «Познакомиться» всегда доступен в панели Jarvis.',
    'I need a brain first': 'Сначала нужна модель ИИ',
    'Connect an AI account in the Jarvis panel, then try Get to Know Me again.': 'Подключите аккаунт ИИ или локальную модель в панели и повторите.',
    "That didn't work": 'Не получилось',
    "I couldn't reach the AI. Try Get to Know Me from the Jarvis panel in a moment.": 'Не удалось связаться с ИИ. Попробуйте позже в панели Jarvis.',
    'Tell me more?': 'Расскажите подробнее?', 'Nice to meet you': 'Приятно познакомиться',
    'Waiting for AI response… (or Skip below)': 'Ожидание ответа ИИ… (или пропустите ниже)',
    'Welcome': 'Добро пожаловать', 'About you': 'О вас', 'Find me': 'Найди меня', 'Second Brain': 'Второй мозг',
    "I'm not a chatbot": 'Я не обычный чат-бот', "Here's what I can do": 'Что я умею', "What I'll remember": 'Что я запомню',
    'Copy': 'Копировать', 'Copied': 'Скопировано', 'Clear': 'Сбросить', 'Nice!': 'Отлично!', 'Yes!': 'Да!', 'Super': 'Супер!',
  };

  const EN_BACK = {
    // the desktop HUD (live-wallpaper.html) is written in German
    '⚡ 1-Klick Skill-Profil wählen': '⚡ Pick a 1-click skill profile', '+ Neues Projekt': '+ New project', 'Ordner & Plan': 'Folder & plan',
    'Recherchieren': 'Research', 'Web & Quellen': 'Web & sources', 'App bauen': 'Build an app', 'Code & Tests': 'Code & tests',
    'Webseite': 'Website', 'UI & Responsive': 'UI & responsive', 'Planen': 'Plan', 'Projekt-Graph': 'Project graph', 'Repo-Analyse': 'Repo analysis',
    '◉ Konnektoren': '◉ Connectors', '◈ Gehirn': '◈ Brain', '◈ Hub & Gehirn': '◈ Hub & brain', 'Gehirn (3D)': 'Brain (3D)', 'Schichten & Speicher': 'Layers & memory', '◎ Graph-Welt': '◎ Graph world', '▤ Datenzugriffe': '▤ Data access', 'A2A Bus: Bereit': 'A2A bus: ready',
    '👁 Sehen': '👁 See', 'Jarvis Tastenkürzel': 'Jarvis shortcuts', '+ Neu': '+ New', 'KI-Modell wechseln': 'Switch AI model',
    'Chatfenster öffnen (Strg+Umschalt)': 'Open the chat window (Ctrl+Shift)', 'Mikrofon starten/stoppen (Strg+Alt)': 'Start/stop the microphone (Ctrl+Alt)',
    'Bildschirmbereich zeigen & fragen': 'Show a screen area & ask', 'Gemini Live Sprachgespräch': 'Gemini Live voice call',
    'Einstellungen öffnen': 'Open settings', 'Tastenkürzel anzeigen/verstecken': 'Show/hide shortcuts', 'Neuen Konnektor hinzufügen': 'Add a new connector',
    'Bereit · Win+D fest': 'Ready · Win+D safe', 'Bereit · 0 Icon-Konflikte': 'Ready · 0 icon conflicts', 'Aktive Tastenkürzel': 'Active shortcuts',
    'Hi, ich bin Projekt Jarvis KI-Hub (v0.8 Gemini).': "Hi, I'm Projekt Jarvis KI-Hub (v0.8 Gemini).",
    // the edition and integrations steps of the setup guide
    'Integrationen': 'Integrations', 'Integrationen & Steuerung': 'Integrations & control',
    'Wähle beim Einrichten dein Design — oder später umschaltbar.': 'Pick your design during setup — or switch later.',
    'CNC-Aluminium Gehäusefarbe.': 'CNC aluminium case colour.',
    'Wähle direkt beim Einrichten, ob Google Drive, Kalender, Browser & Windows-Steuerung sofort aktiv sein sollen.':
      'Choose during setup whether Google Drive, Calendar, browser & Windows control should be active right away.',
    'Optionale Integrationen lassen sich jederzeit im Jarvis Panel unter Fähigkeiten → Konnektoren ändern.':
      'Optional integrations can be changed any time in the Jarvis panel under Abilities → Connectors.',
  };

  const PATS_DE = [
    [/^Voice for (.+)$/, (_, n) => `Stimme für ${n}`],
    [/^Hold (.+) to talk$/, (_, k) => `Zum Sprechen ${k} gedrückt halten`],
    [/^Hold (.+) and talk$/, (_, k) => `Halte ${k} und sprich`],
    [/^Tap (.+)$/, (_, k) => `Tippe ${k}`],
    [/^Downloading (.+?)\.\s*You can keep going\.$/, (_, sz) => `Lade ${sz} herunter. Du kannst weitergehen.`],
    [/^Downloading the voice model…\s*(.+)$/, (_, p) => `Lade Sprachmodell… ${p}`],
    [/^Downloading (.+)$/, (_, x) => `Lädt herunter ${x}`],
    [/^One-time download,\s*(.+?)\.\s*Speech stays on (.+)\.$/, (_, sz) => `Einmaliger Download (${sz}). Sprache bleibt auf diesem PC.`],
    [/^One download so I can hear you\.\s*Your voice never leaves (.+)\.$/, () => 'Ein einziger Download, damit ich dich höre. Deine Stimme verlässt diesen PC nie.'],
    [/^Speech stays on (.+)\.$/, () => 'Spracherkennung bleibt lokal auf diesem PC.'],
    [/^Needs a (.+) download$/, (_, sz) => `Benötigt einen Download (${sz})`],
    [/^Download \((.+)\)$/, (_, sz) => `Herunterladen (${sz})`],
    [/^Jarvis (.+) is up to date$/, (_, v) => `Projekt Jarvis ${v} ist aktuell`],
    [/^Automatic \((.+)\)$/, (_, m) => `Automatisch (${m})`],
    [/^Sign in to (.+)$/, (_, n) => `Anmelden bei ${n}`],
    [/^Add (.+) API key$/, (_, n) => `${n} API-Key hinzufügen`],
    [/^Change the (.+) API key$/, (_, n) => `${n} API-Key ändern`],
    [/^Paste your (.+) API key$/, (_, n) => `Deinen ${n} API-Key einfügen`],
    [/^Search (\d+) memories$/, (_, n) => `${n} Erinnerungen durchsuchen`],
    [/^Forget all (\d+)$/, (_, n) => `Alle ${n} vergessen`],
    [/^Forget all (\d+) things I remember$/, (_, n) => `Alle ${n} Dinge vergessen, die ich mir merke`],
    [/^Question (\d+) of (\d+)$/, (_, a, b) => `Frage ${a} von ${b}`],
    [/^Step (\d+) of (\d+):\s*(.+)$/, (_, a, b, s) => `Schritt ${a} von ${b}: ${DE[s] || s}`],
    [/^Nice to meet you\.\s*(.+)$/, (_, s) => `Schön, dich kennenzulernen. ${s}`],
    [/^Today:\s*(\d+)\s*requests?\s*·\s*(.+)$/, (_, n, tok) => `Heute: ${n} ${n === '1' ? 'Anfrage' : 'Anfragen'} · ${tok}`],
    [/^(.+):\s*page (\d+) of (\d+)$/, (_, lbl, pg, tot) => `${DE[lbl] || lbl}: Seite ${pg} von ${tot}`],
    [/^(\d+)\s+skills?$/, (_, n) => `${n} ${n === '1' ? 'Skill' : 'Skills'}`],
    [/^View the skill (.+)$/, (_, s) => `Skill „${s}“ ansehen`],
    [/^Remove the skill (.+)$/, (_, s) => `Skill „${s}“ entfernen`],
    [/^Forget:\s*(.+)$/, (_, s) => `Vergessen: ${s}`],
    [/^Done:\s*(.+)$/, (_, s) => `Erledigt: ${s}`],
    [/^Drop:\s*(.+)$/, (_, s) => `Verwerfen: ${s}`],
    [/^No match for "(.+)"\.$/, (_, q) => `Keine Treffer für „${q}“.`],
    [/^Overdue\s*·\s*(.+)$/, (_, w) => `Überfällig · ${w}`],
    [/^(\d+) open$/, (_, n) => `${n} offen`],
    [/^Connected\s*·\s*(\d+)\s*tools?$/, (_, n) => `Verbunden · ${n} ${n === '1' ? 'Tool' : 'Tools'}`],
    [/^Remove (.+) from Jarvis$/, (_, p) => `${p} aus Jarvis entfernen`],
    [/^Add a (.+) key to hear me talk\.$/, (_, t) => `${t}-Key hinzufügen, um meine Stimme zu hören.`],
    [/^Add a (.+) key$/, (_, t) => `${t}-Key hinzufügen`],
    [/^Change the (.+) key$/, (_, t) => `${t}-Key ändern`],
    [/^Remove the (.+) key$/, (_, t) => `${t}-Key entfernen`],
    [/^Get a (free )?(.+) API key \(opens your browser\)$/, (_, f, n) => `${f ? 'Kostenlosen ' : ''}${n} API-Key holen (öffnet Browser)`],
    [/^Needs a (.+) download$/, (_, sz) => `Benötigt einen Download (${sz})`],
    [/^(.+): connected$/, (_, p) => `${p}: verbunden`],
    [/^Drawing:\s*(.+)$/, (_, d) => `Zeichne: ${d}`],
    [/^Effort for (.+)$/, (_, m) => `Denktiefe für ${m}`],
    [/^Order:\s*(.+)$/, (_, o) => `Reihenfolge: ${o}`],
    [/^Using (.+) for this job$/, (_, m) => `Nutzt ${m} für diese Aufgabe`],
    [/^Using (.+) for now$/, (_, m) => `Nutzt aktuell ${m}`],
    [/^(.+?) is at its limit until (.+)$/, (_, p, t) => `${p} ist am Limit bis ${t}`],
    [/^(.+?) is at its limit; I'll try it again soon$/, (_, p) => `${p} ist am Limit – nächster Versuch folgt bald`],
    [/^Codex unavailable:\s*(.+)$/, (_, r) => `Codex nicht verfügbar: ${r}`],
    [/^Jarvis (.+) is here!$/, (_, v) => `Projekt Jarvis ${v} ist verfügbar!`],
    [/^Install Jarvis (.+) and restart$/, (_, v) => `Jarvis ${v} installieren & neu starten`],
    [/^Update to (.+)$/, (_, v) => `Auf ${v} aktualisieren`],
    [/^Run (.+) now$/, (_, t) => `${t} jetzt ausführen`],
    [/^Ask (.+), or tap (.+) anywhere$/, (_, n, k) => `${n} fragen oder überall ${k} tippen`],
    [/^Or tap (.+) anywhere$/, (_, k) => `Oder überall ${k} tippen`],
    [/^Saved in (.+)$/, (_, w) => `Gespeichert in: ${DE[w] || w}`],
  ];
  const PATS_RU = [
    [/^Voice for (.+)$/, (_, n) => `Голос для ${n}`],
    [/^Hold (.+) to talk$/, (_, k) => `Удерживайте ${k} для речи`],
    [/^Downloading (.+?)\.\s*You can keep going\.$/, (_, sz) => `Загрузка ${sz}. Можно продолжать.`],
    [/^Downloading the voice model…\s*(.+)$/, (_, p) => `Загрузка голосовой модели… ${p}`],
    [/^Downloading (.+)$/, (_, x) => `Загрузка ${x}`],
    [/^One-time download,\s*(.+?)\.\s*Speech stays on (.+)\.$/, (_, sz) => `Разовая загрузка (${sz}). Речь обрабатывается на этом ПК.`],
    [/^One download so I can hear you\.\s*Your voice never leaves (.+)\.$/, () => 'Одна загрузка, чтобы я вас слышал. Речь не покидает этот ПК.'],
    [/^Speech stays on (.+)\.$/, () => 'Распознавание речи остаётся на этом ПК.'],
    [/^Download \((.+)\)$/, (_, sz) => `Скачать (${sz})`],
    [/^Jarvis (.+) is up to date$/, (_, v) => `Projekt Jarvis ${v} актуален`],
    [/^Automatic \((.+)\)$/, (_, m) => `Авто (${m})`],
    [/^Sign in to (.+)$/, (_, n) => `Войти в ${n}`],
    [/^Add (.+) API key$/, (_, n) => `Добавить ключ ${n}`],
    [/^Search (\d+) memories$/, (_, n) => `Поиск среди ${n} записей`],
    [/^Forget all (\d+)$/, (_, n) => `Забыть все (${n})`],
    [/^Forget all (\d+) things I remember$/, (_, n) => `Забыть все ${n} записей`],
    [/^Question (\d+) of (\d+)$/, (_, a, b) => `Вопрос ${a} из ${b}`],
    [/^Nice to meet you\.\s*(.+)$/, (_, s) => `Приятно познакомиться. ${s}`],
  ];

  // The overlay's own words (desktop.html). Checked before DE, whose 'Listening' is the panel page's name.
  const OVERLAY_DE = {
    'Listening': 'Hört zu', 'Listening…': 'Hört zu…', 'Listening… tap again to send': 'Hört zu… nochmal tippen zum Senden',
    'Live · Listening…': 'Live · Hört zu…', 'Live · Connecting…': 'Live · Verbinde…', 'Answering': 'Antwortet', 'Showing you': 'Zeigt es dir',
    'Thinking': 'Denkt nach', 'Working': 'Arbeitet', 'Something went wrong.': 'Etwas ist schiefgelaufen.', 'Needs your OK': 'Braucht dein OK',
    'Searching the web': 'Sucht im Web', 'Writing it up': 'Schreibt es auf', 'From the web': 'Aus dem Web', 'Answer': 'Antwort',
    'Answer from the web': 'Antwort aus dem Web', 'Close': 'Schließen', 'Message for Jarvis': 'Nachricht an Jarvis',
    'Open folder': 'Ordner öffnen', 'Open file': 'Datei öffnen', 'Open page': 'Seite öffnen', 'Agents': 'Agenten',
    'Waiting for your yes': 'Wartet auf dein Ja', 'Starting': 'Startet', 'Allow': 'Erlauben', "Don't allow": 'Nicht erlauben', 'Auto (allow all)': 'Auto (alles erlauben)',
    'Stopping…': 'Stoppt…', 'Carrying on': 'Macht weiter', 'Carrying on without that': 'Macht ohne das weiter', 'Dismiss': 'Ausblenden',
    'Stop': 'Stopp', 'Done': 'Fertig', 'Stopped': 'Gestoppt', 'something went wrong': 'etwas ist schiefgelaufen',
    'Copied to your clipboard': 'In die Zwischenablage kopiert', 'Handed off': 'Übergeben', 'Try again': 'Nochmal versuchen',
    'Right.': 'Richtig.', 'Next': 'Weiter', 'See score': 'Ergebnis ansehen', 'Try it': 'Ausprobieren', 'Today': 'Heute',
    'Nothing due today': 'Heute ist nichts fällig', 'Nothing on your list yet': 'Noch nichts auf deiner Liste', 'Later': 'Später',
  };
  const OVERLAY_PATS_DE = [
    [/^Live · Listening… tap (.+) or Esc to hang up$/, (_, k) => `Live · Hört zu… ${k} oder Esc tippen zum Auflegen`],
    [/^Live · Listening… (.+)$/, (_, h) => `Live · Hört zu… ${h}`],
    [/^Reading (.+)$/, (_, d) => `Liest ${d}`],
    [/^Couldn't finish: (.+)$/s, (_, r) => `Nicht geschafft: ${jarvisT(r)}`],
    [/^Not quite: it's ([A-D])\.$/, (_, l) => `Nicht ganz: Es ist ${l}.`],
    [/^Confirm: stop (.+)$/s, (_, t) => `Bestätigen: ${t} stoppen`],
    [/^Stop (.+)$/s, (_, t) => `${t} stoppen`],
    [/^Dismiss (.+)$/s, (_, t) => `${t} ausblenden`],
  ];
  // A fixed overlay word in the UI language; anything it doesn't know comes back as it was.
  function jarvisT(text) {
    if (typeof text !== 'string' || !text.trim()) return text;
    const lang = getLang();
    if (lang === 'de') {
      const core = text.trim();
      if (Object.hasOwn(OVERLAY_DE, core)) return OVERLAY_DE[core];
      for (const [re, fn] of OVERLAY_PATS_DE) { const m = core.match(re); if (m) return fn(...m); }
    }
    return lang === 'en' ? text : translateString(text, lang);
  }
  window.jarvisT = jarvisT;

  const getLang = () => {
    try { return localStorage.getItem(KEY) || 'de'; } catch { return 'de'; }
  };
  const syncSelect = (lang) => {
    const sel = document.getElementById('jarvis-lang');
    if (!sel) return;
    for (const o of sel.querySelectorAll('option')) o.toggleAttribute('selected', o.value === lang);
    try { if (sel.value !== lang) sel.value = lang; } catch {}
  };
  const setLang = (lang) => {
    try { localStorage.setItem(KEY, lang); } catch {}
    document.documentElement.lang = lang;
    applyAll(lang);
    syncSelect(lang);
  };

  function translateString(raw, lang) {
    if (!raw || !raw.trim()) return raw;
    const lead = raw.match(/^\s*/)[0], trail = raw.match(/\s*$/)[0], core = raw.trim();
    if (lang === 'en') return EN_BACK[core] ? `${lead}${EN_BACK[core]}${trail}` : raw;
    const dict = lang === 'ru' ? RU : DE;
    if (dict[core]) return `${lead}${dict[core]}${trail}`;
    const pats = lang === 'ru' ? PATS_RU : PATS_DE;
    for (const [re, fn] of pats) {
      const m = core.match(re);
      if (m) return `${lead}${fn(...m)}${trail}`;
    }
    return raw;
  }

  const origWord = new WeakMap();
  const lastWord = new WeakMap();
  let applying = false;
  function applyNode(root, lang) {
    if (!root) return;
    const WORD_SEL = '#chat-q, #chat-lead, #chat-hint';
    if (root.querySelectorAll || root.matches?.(WORD_SEL) || root.closest?.(WORD_SEL)) {
      const boxes = new Set();
      if (root.matches?.(WORD_SEL)) boxes.add(root);
      else if (root.closest) {
        const up = root.closest(WORD_SEL);
        if (up) boxes.add(up);
      }
      if (root.querySelectorAll) for (const el of root.querySelectorAll(WORD_SEL)) boxes.add(el);
      for (const box of boxes) {
        const raw = (box.textContent || '').replace(/\s+/g, ' ').trim();
        if (!raw) { origWord.delete(box); lastWord.delete(box); continue; }
        if (!origWord.has(box) || (lastWord.has(box) && raw !== lastWord.get(box))) origWord.set(box, raw);
        const orig = origWord.get(box);
        const next = translateString(orig, lang);
        lastWord.set(box, next);
        if (next !== raw && (next !== orig || lang === 'en')) {
          const parts = [];
          next.split(/\s+/).filter(Boolean).forEach((w, idx) => {
            if (idx) parts.push(' ');
            const sp = document.createElement('span');
            sp.className = 'chat-w';
            sp.textContent = w;
            parts.push(sp);
          });
          box.replaceChildren(...parts);
        }
      }
    }
    const SHOW_TEXT = typeof NodeFilter !== 'undefined' ? NodeFilter.SHOW_TEXT : 4;
    const w = document.createTreeWalker(root, SHOW_TEXT);
    for (let n; (n = w.nextNode()); ) {
      const p = n.parentElement;
      if (!p || p.tagName === 'SCRIPT' || p.tagName === 'STYLE' || p.closest?.('#jarvis-lang') || p.closest?.(WORD_SEL)) continue;
      if (!origText.has(n) || (lastText.has(n) && n.nodeValue !== lastText.get(n))) origText.set(n, n.nodeValue);
      const next = translateString(origText.get(n), lang);
      lastText.set(n, next);
      if (n.nodeValue !== next) n.nodeValue = next;
    }
    if (root.querySelectorAll) {
      for (const el of root.querySelectorAll('[placeholder], [title], [aria-label], [data-tip]')) {
        if (el.id === 'jarvis-lang') continue;
        let rec = origAttr.get(el), lrec = lastAttr.get(el);
        if (!rec) { rec = {}; origAttr.set(el, rec); }
        if (!lrec) { lrec = {}; lastAttr.set(el, lrec); }
        for (const a of ['placeholder', 'title', 'aria-label', 'data-tip']) {
          if (!el.hasAttribute(a)) continue;
          const cur = el.getAttribute(a);
          if (!(a in rec) || (a in lrec && cur !== lrec[a])) rec[a] = cur;
          const next = translateString(rec[a], lang);
          lrec[a] = next;
          if (cur !== next) el.setAttribute(a, next);
        }
      }
    }
  }

  function applyAll(lang = getLang()) {
    if (applying) return;
    applying = true;
    try { applyNode(document.body, lang); } finally { applying = false; }
  }

  function injectPicker() {
    if (document.getElementById('jarvis-lang')) return;
    const style = document.createElement('style');
    style.textContent = `
      #jarvis-lang-wrap { display:inline-flex; align-items:center; gap:6px; margin-inline-start:auto; flex:none; font-size:11px; }
      #jarvis-lang { background:var(--panel, #0b1c20); color:var(--ink, #e6f6f8); border:1px solid var(--line-hi, #17363d); border-radius:4px; padding:2px 6px; font:inherit; cursor:pointer; }
      header.top { display:flex; align-items:center; justify-content:space-between; gap:10px; }
    `;
    document.head.appendChild(style);

    const wrap = document.createElement('label');
    wrap.id = 'jarvis-lang-wrap';
    const sel = document.createElement('select');
    sel.id = 'jarvis-lang';
    sel.setAttribute('aria-label', 'Language / Sprache / Язык');
    for (const [val, txt] of [['de', 'Deutsch'], ['en', 'English'], ['ru', 'Русский']]) {
      const opt = document.createElement('option');
      opt.value = val;
      opt.textContent = txt;
      if (val === getLang()) opt.setAttribute('selected', '');
      sel.appendChild(opt);
    }
    syncSelect(getLang());
    sel.addEventListener('change', () => {
      setLang(sel.value);
      const inv = window.__TAURI_INTERNALS__?.invoke || window.__TAURI__?.core?.invoke;
      if (inv) inv('sidecar_send', { msg: { type: 'panel_prefs', uiLang: sel.value } }).catch(() => {});
    });
    wrap.append(sel);

    const panelWho = document.querySelector('.head .who');
    const obTop = document.querySelector('header.top');
    const ccHeader = document.querySelector('body > header > div:last-child');
    if (panelWho) {
      const quit = panelWho.querySelector('.head-quit');
      if (quit) { quit.style.marginInlineStart = '6px'; panelWho.insertBefore(wrap, quit); }
      else panelWho.appendChild(wrap);
    } else if (obTop) {
      obTop.appendChild(wrap);
    } else if (ccHeader) {
      wrap.style.marginInlineEnd = '8px';
      ccHeader.prepend(wrap);
    }
  }

  function init() {
    injectPicker();
    applyAll(getLang());
    const obs = new MutationObserver(() => applyAll(getLang()));
    obs.observe(document.body, {
      childList: true, subtree: true, characterData: true,
      attributes: true, attributeFilter: ['title', 'placeholder', 'aria-label', 'data-tip'],
    });
  }

  window.JarvisI18n = { getLang, setLang, applyAll, t: jarvisT, DE, RU };
  if (manual) return;
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
