// The words Jarvis itself shows and says (overlay bubbles, ask fields, tool tags, panel notes, the desktop HUD) in
// the UI language (config.uiLang). Most of them are written in English, the HUD's in German: `loc` turns either
// into the other. Model replies are never touched here: their language is the prompt's job (OUTPUT_LANG_RULES).
// Unknown text passes through unchanged, so a missing entry shows the original, never nothing.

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
};

// Most specific first: a sentence must never be caught by a short activity pattern below it.
const PATS_DE = [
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
  return text;
}
export const setUiLang = (lang) => { current = ['de', 'en', 'ru'].includes(lang) ? lang : 'de'; };

/** An overlay/guide message with its fixed words in the UI language (a copy; replies from the model are left alone). */
export function localizeUi(msg) {
  if (!msg || typeof msg !== 'object') return msg;
  if (msg.kind === 'say' && typeof msg.text === 'string') return { ...msg, text: tr(msg.text) };
  if (msg.kind === 'ask') return { ...msg, ...(msg.placeholder ? { placeholder: tr(msg.placeholder) } : {}), ...(Array.isArray(msg.choices) ? { choices: msg.choices.map((c) => tr(String(c))) } : {}) };
  if (msg.kind === 'agent' && msg.e?.anim && (msg.e.anim.label || msg.e.anim.detail)) {
    const a = msg.e.anim;
    return { ...msg, e: { ...msg.e, anim: { ...a, label: tr(a.label), detail: tr(a.detail) } } };
  }
  return msg;
}
