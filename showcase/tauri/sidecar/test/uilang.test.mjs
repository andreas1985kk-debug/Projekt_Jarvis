// Jarvis's own words in the UI language: German for the English ones, English for the HUD's German ones.
import assert from 'node:assert/strict';
import { localizeUi, setUiLang, tr } from '../uilang.mjs';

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
console.log('uilang ok');
