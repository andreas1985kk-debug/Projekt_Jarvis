// Unit tests for Windows blacklist screen masking (`T035`, `T038`).
import assert from 'node:assert/strict';
import { BLACK_FRAME_BASE64, guardScreenCapture, matchBlacklistedWindow } from '../privacy-screen.mjs';

assert.ok(BLACK_FRAME_BASE64.length > 20);

// Safe window passes unmasked
const safeHit = matchBlacklistedWindow({ app: 'Code.exe', title: 'kanban.mjs - Visual Studio Code' });
assert.equal(safeHit.blocked, false);

// Sensitive password managers / banking / tax apps match blacklist
for (const win of [
  { app: 'KeePassXC.exe', title: 'Passwords.kdbx - KeePassXC' },
  { app: '1Password.exe', title: '1Password Vault' },
  { app: 'msedge.exe', title: 'Sparkasse Online-Banking - Anmeldung' },
  { app: 'chrome.exe', title: 'ELSTER Steuererklaerung 2025' },
]) {
  const m = matchBlacklistedWindow(win);
  assert.equal(m.blocked, true, `Expected blacklist hit for ${win.app} / ${win.title}`);
}

// Custom PrivacyPolicy windowBlacklist pattern
assert.equal(matchBlacklistedWindow({ app: 'CustomVault.exe', title: 'Secrets' }, {
  windowBlacklist: [{ processName: 'CustomVault', titleRegex: 'Secrets' }],
}).blocked, true);

// guardScreenCapture keeps audio running while emitting black placeholder frame
const masked = guardScreenCapture(
  { app: '1Password.exe', title: 'Master Vault' },
  { captureFrame: () => { throw new Error('Must not capture blacklisted window'); } },
);
assert.equal(masked.masked, true);
assert.equal(masked.placeholderMode, 'black_frame');
assert.equal(masked.audioActive, true);
assert.equal(masked.image.data, BLACK_FRAME_BASE64);

const unmasked = guardScreenCapture(
  { app: 'Code.exe', title: 'main.rs' },
  { captureFrame: () => ({ mediaType: 'image/jpeg', data: 'REAL_FRAME' }) },
);
assert.equal(unmasked.masked, false);
assert.equal(unmasked.image.data, 'REAL_FRAME');

console.log('privacy-screen tests: passed');
