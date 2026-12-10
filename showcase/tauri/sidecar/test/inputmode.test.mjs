// Tests for Hybrid Voice Input Mode ("Eingabe" / "Eingabe ein" -> "Eingabe aus") parser, spacing, and native wiring.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { formatDictatedChunk, parseInputModeStart, parseInputModeStop, parseInputModeTurn } from '../inputmode.mjs';

// 1. Start triggers & false-positive guards
assert.deepEqual(parseInputModeStart('Eingabe'), { tail: '' });
assert.deepEqual(parseInputModeStart('Marvin, Eingabe ein'), { tail: '' });
assert.deepEqual(parseInputModeStart('Hey Marvin, Eingabemodus an'), { tail: '' });
assert.deepEqual(parseInputModeStart('Eingabe: Hallo zusammen'), { tail: 'Hallo zusammen' });
assert.equal(parseInputModeStart('Warum funktioniert die Eingabe nicht?'), null, 'bug question does not start input mode');
assert.equal(parseInputModeStart('Wo ist das Eingabefeld?'), null, 'question does not start input mode');
assert.equal(parseInputModeStart('Eingabe aus'), null, 'stop command never parses as start');

// 2. Stop triggers
for (const phrase of ['Eingabe aus', 'Eingabemodus aus', 'Marvin, Eingabe aus.', 'Bitte Eingabe beenden', 'Diktat aus', 'Eingabe stopp']) {
  assert.equal(parseInputModeStop(phrase), true, `stops on "${phrase}"`);
}
assert.equal(parseInputModeStop('Wir machen die Eingabe aus dem Stegreif'), false, 'ordinary sentence does not stop');

// 3. Hybrid turn classification while locked: 1:1 dictation vs submit vs AI compose
assert.deepEqual(parseInputModeTurn('Hallo Thomas, ich bin um 18 Uhr da'), {
  kind: 'dictate', text: 'Hallo Thomas, ich bin um 18 Uhr da', submit: false,
});
assert.deepEqual(parseInputModeTurn('Wir müssen den Brief noch absenden'), {
  kind: 'dictate', text: 'Wir müssen den Brief noch absenden', submit: false,
}, 'mid-sentence "absenden" does not trigger unwanted Enter');
assert.deepEqual(parseInputModeTurn('Bin gleich da. Absenden'), {
  kind: 'dictate', text: 'Bin gleich da', submit: true,
});
assert.deepEqual(parseInputModeTurn('Bin gleich da und absenden'), {
  kind: 'dictate', text: 'Bin gleich da', submit: true,
});
assert.deepEqual(parseInputModeTurn('Absenden'), { kind: 'submit', text: '' });
assert.deepEqual(parseInputModeTurn('Bitte Enter'), { kind: 'submit', text: '' });
assert.deepEqual(parseInputModeTurn('Eingabe aus'), { kind: 'stop' });

assert.deepEqual(parseInputModeTurn('Marvin, schreib ihm dass es mir leidtut'), {
  kind: 'ai', instruction: 'schreib ihm dass es mir leidtut',
});
assert.deepEqual(parseInputModeTurn('Formuliere das etwas höflicher'), {
  kind: 'ai', instruction: 'Formuliere das etwas höflicher',
});
assert.deepEqual(parseInputModeTurn('Marvin, Eingabe aus'), { kind: 'stop' });

// 4. Smart chunk spacing
assert.equal(formatDictatedChunk('Hallo', { hasTyped: false, lastChar: '' }), 'Hallo');
assert.equal(formatDictatedChunk('wie geht es?', { hasTyped: true, lastChar: 'o' }), ' wie geht es?');
assert.equal(formatDictatedChunk('!', { hasTyped: true, lastChar: 'o' }), '!');
assert.equal(formatDictatedChunk('neu', { hasTyped: true, lastChar: ' ' }), 'neu');

// 5. Native Rust & sidecar wiring sanity checks
const readRel = (p) => fs.readFileSync(fileURLToPath(new URL(p, import.meta.url)), 'utf8');
const handsMain = readRel('../../src-tauri/hands-win/src/main.rs');
const handsAct = readRel('../../src-tauri/hands-win/src/act.rs');
const handsUia = readRel('../../src-tauri/hands-win/src/uia.rs');
const sidekick = readRel('../sidekick.mjs');
assert.ok(handsMain.includes('"focused"') && handsMain.includes('"type-focused"'), 'hands-win exposes focused and type-focused commands');
assert.ok(handsAct.includes('pub fn type_focused('), 'act.rs implements type_focused');
assert.ok(handsUia.includes('pub fn focused_info(') && handsUia.includes('UIA_IsPasswordPropertyId'), 'uia.rs reads focused_info and guards password fields');
assert.ok(sidekick.includes('enter_input_mode') && sidekick.includes('type_locked_field') && sidekick.includes('exit_input_mode') && sidekick.includes('inputModeLine()'), 'sidekick wires Hybrid Input Mode tools and live prompt');

console.log('inputmode tests: passed');
