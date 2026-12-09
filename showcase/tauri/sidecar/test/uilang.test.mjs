// Jarvis's own words in the UI language: German for the English ones, English for the HUD's German ones.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { localizeUi, setUiLang, tr, trExact } from '../uilang.mjs';
import { describe } from '../activity.mjs';

assert.equal(tr('Fresh start. What are we doing?', 'de'), 'Neuer Start. Was machen wir?');
assert.equal(tr('Voice is off. Switch it on on the Listening page in Settings.', 'de'), 'Die Spracheingabe ist aus. Schalte sie in Settings auf der Seite „Zuhören & Mikro“ ein.');
assert.equal(tr('My voice is ready. Hold Ctrl and Alt to talk to me.', 'de'), 'Meine Stimme ist bereit. Halte Ctrl und Alt gedrückt, um mit mir zu sprechen.');
assert.equal(tr('Done. I forgot 1 thing about you.', 'de'), 'Erledigt. Ich habe 1 Sache über dich vergessen.');
assert.equal(tr('Done. I forgot 3 things about you.', 'de'), 'Erledigt. Ich habe 3 Dinge über dich vergessen.');
assert.equal(tr('Run `npm test`? It runs code.', 'de'), '`npm test` ausführen? It runs code.');
// a sentence wins over the short activity line it starts like
assert.equal(tr('Opening Gemini in your browser. Sign in there!', 'de'), 'Ich öffne Gemini in deinem Browser. Melde dich dort an!');
assert.equal(tr('Looking at a picture on example.com', 'de'), 'Schaut ein Bild auf example.com an');
assert.equal(tr('Looking at your screen', 'de'), 'Schaut auf deinen Bildschirm');
assert.equal(tr("Couldn't finish: read notes.md", 'de'), 'Nicht geschafft: notes.md gelesen');
// unknown text, the model's words and other languages pass through
assert.equal(tr('Something the model said.', 'de'), 'Something the model said.');
assert.equal(tr('Fresh start. What are we doing?', 'en'), 'Fresh start. What are we doing?');
assert.equal(tr('Fresh start. What are we doing?', 'ru'), 'Fresh start. What are we doing?');
assert.equal(tr('', 'de'), '');
assert.equal(tr(undefined, 'de'), undefined);
// the HUD's German in English
assert.equal(tr('Live hört zu…', 'en'), 'Live listening…');
assert.equal(tr('Nutzt: Chrome / Web', 'en'), 'Using: Chrome / Web');
assert.equal(tr('Live hört zu…', 'de'), 'Live hört zu…');

// messages: say, ask (choices keep their order: index 0 is still yes), tool tags; replies untouched
setUiLang('de');
assert.deepEqual(localizeUi({ kind: 'say', text: 'Text only from now on.', mood: 'happy' }), { kind: 'say', text: 'Ab jetzt nur noch Text.', mood: 'happy' });
assert.deepEqual(localizeUi({ kind: 'ask', id: 'a1', placeholder: 'Run `ls`?', choices: ['Allow', "Don't allow"] }),
  { kind: 'ask', id: 'a1', placeholder: '`ls` ausführen?', choices: ['Erlauben', 'Nicht erlauben'] });
assert.deepEqual(localizeUi({ kind: 'agent', e: { type: 'tool', id: 't', anim: { tool: 'look', label: 'looking at', detail: 'your screen' } } }).e.anim,
  { tool: 'look', label: 'schaut auf', detail: 'deinen Bildschirm' });
const reply = { kind: 'agent', e: { type: 'text', text: 'Fresh start. What are we doing?' } };
assert.equal(localizeUi(reply), reply);
setUiLang('en');
assert.equal(localizeUi({ kind: 'say', text: 'Text only from now on.' }).text, 'Text only from now on.');
setUiLang('xx');
assert.equal(tr('Text only from now on.'), 'Ab jetzt nur noch Text.'); // unknown languages fall back to the default, German
assert.equal(tr('Started the agent Website', 'de'), 'Agent Website gestartet');
assert.equal(tr('Opening a window', 'de'), 'Öffnet ein Fenster');

// why safety.mjs asked about something or refused it: in the ask bubble and in the step trail
assert.equal(tr('Run `rm x`? This deletes files.', 'de'), '`rm x` ausführen? Das löscht Dateien.');
assert.equal(tr('Run `rm -r x`? This deletes folders and everything inside them.', 'de'), '`rm -r x` ausführen? Das löscht Ordner und alles darin.');
assert.equal(tr('Overwrite ~/notes.md?', 'de'), '~/notes.md überschreiben?');
assert.equal(tr('Connect to https://mcp.example.com', 'de'), 'Mit https://mcp.example.com verbinden?');
assert.equal(tr('Blocked for safety: `reg` would change the Windows registry.', 'de'), 'Aus Sicherheitsgründen blockiert: `reg` würde die Windows-Registry ändern.');
assert.equal(tr('Blocked for safety: `sudo` needs admin rights.', 'de'), 'Aus Sicherheitsgründen blockiert: `sudo` braucht Administratorrechte.');
assert.equal(tr('That is raw evidence in your second brain, so it is read-only.', 'de'), 'Das sind Rohdaten aus deinem Second Brain, deshalb nur lesbar.');
assert.equal(tr('I only open web, mail, settings and safe app links, not javascript: links.', 'de'), 'Ich öffne nur Web-, Mail-, Einstellungs- und sichere App-Links, keine javascript:-Links.');
// the step trail and the panel's status line
assert.equal(tr('YOUR REQUEST', 'de'), 'DEIN AUFTRAG');
assert.equal(tr('3 DONE · 1 SKIPPED', 'de'), '3 erledigt · 1 übersprungen');
assert.equal(tr('2 OF 5 DONE', 'de'), '2 von 5 erledigt');
assert.equal(tr('Thinking', 'de'), 'Denkt nach');
assert.equal(tr('Okay, stopping.', 'de'), 'Okay, ich höre auf.');
// a name that reads like a sentence stays as it is in a tool tag's detail (the fixed words still translate)
assert.equal(tr('Looking at Chrome', 'de'), 'Schaut auf Chrome');
assert.equal(trExact('Looking at Chrome', 'de'), 'Looking at Chrome');
assert.equal(trExact('your screen', 'de'), 'deinen Bildschirm');
assert.deepEqual(localizeUi({ kind: 'agent', e: { type: 'tool', anim: { label: 'reading', detail: 'Looking at Chrome' } } }).e.anim, { label: 'liest', detail: 'Looking at Chrome' });
assert.deepEqual(localizeUi({ kind: 'agent', e: { type: 'trail', head: 'YOUR REQUEST', steps: [{ text: 'Read the file', state: 'bad', why: 'That is raw evidence in your second brain, so it is read-only.' }] } }).e,
  { type: 'trail', head: 'DEIN AUFTRAG', steps: [{ text: 'Read the file', state: 'bad', why: 'Das sind Rohdaten aus deinem Second Brain, deshalb nur lesbar.' }] });
assert.equal(localizeUi({ kind: 'agent', e: { type: 'error', message: 'Okay, stopping.' } }).e.message, 'Okay, ich höre auf.');

// Everything anim() can put in a tool tag, and every line activity.mjs makes, has a German version: a new tool
// with an English tag fails here instead of showing up in English later.
{
  const side = fs.readFileSync(new URL('../sidekick.mjs', import.meta.url), 'utf8');
  const from = side.indexOf('function anim('), animSrc = side.slice(from, side.indexOf('\n}\n', from));
  const fixed = (key) => [...animSrc.matchAll(new RegExp(`${key}: '([^']+)'`, 'g'))].map((m) => m[1]);
  for (const label of fixed('label')) assert.notEqual(tr(label, 'de'), label, `tool tag label "${label}"`);
  for (const detail of fixed('detail')) assert.notEqual(trExact(detail, 'de'), detail, `tool tag detail "${detail}"`);
  const names = [...fs.readFileSync(new URL('../activity.mjs', import.meta.url), 'utf8').matchAll(/case '([a-z_]+)':/g)].map((m) => m[1]);
  assert.ok(names.length > 20, 'the tools activity.mjs knows');
  const args = { target: 'Chrome', path: 'notes.md', dir: 'Notes', url: 'https://example.com', name: 'x', server: 's', title: 't', action: 'run_now', beats: [1] };
  for (const name of names) for (const a of [{}, args]) for (const line of describe(name, a) ?? []) {
    if (/\s$/.test(line)) continue; // a tool call without the name it needs: not a line the user ever sees
    assert.notEqual(tr(line, 'de'), line, `${name}: "${line}"`);
  }
}
console.log('uilang ok');
