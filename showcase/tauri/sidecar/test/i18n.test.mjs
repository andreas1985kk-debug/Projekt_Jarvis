// Verifies the shared Deutsch / English / Русский selector and live DOM translation across Onboarding, Panel, and Command Center.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { parseHTML } from 'linkedom';

const i18nJs = fs.readFileSync(new URL('../../../jarvis/i18n.js', import.meta.url), 'utf8');

function mount(relHtml) {
  const html = fs.readFileSync(new URL(relHtml, import.meta.url), 'utf8').replace(/<script[\s\S]*?<\/script>/g, '');
  const w = parseHTML(html);
  const store = new Map();
  const ctx = {
    window: null,
    document: w.document,
    NodeFilter: w.window.NodeFilter,
    MutationObserver: class { observe() {} },
    localStorage: { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v) },
  };
  ctx.window = ctx;
  vm.runInContext(i18nJs, vm.createContext(ctx));
  return { doc: w.document, api: ctx.JarvisI18n };
}

{ // 1. Onboarding starts in German and toggles cleanly between DE, RU, and EN
  const { doc, api } = mount('../../../onboarding/index.html');
  const sel = doc.getElementById('jarvis-lang');
  assert.ok(sel, 'Onboarding has language selector');
  assert.deepEqual([...sel.querySelectorAll('option')].map((o) => o.value), ['de', 'en', 'ru']);
  assert.equal(api.getLang(), 'de');
  assert.equal(doc.querySelector('#look-h').textContent, 'Mein Aussehen');
  assert.equal(doc.querySelector('#edition-h').textContent, 'Desktop-Edition');
  assert.equal(doc.querySelector('#step-secondbrain h1').textContent, 'Dein Second Brain (Wissens-Ordner)');
  api.setLang('ru');
  assert.equal(doc.querySelector('#look-h').textContent, 'Мой облик');
  assert.equal(doc.querySelector('#edition-h').textContent, 'Версия для ПК');
  assert.equal(doc.querySelector('#step-integrations .note').textContent, 'Дополнительные интеграции можно изменить в любой момент в панели Jarvis: Навыки → Коннекторы.');
  assert.equal(doc.querySelector('#step-secondbrain h1').textContent, 'Ваш Второй мозг');
  api.setLang('en');
  assert.equal(doc.querySelector('#look-h').textContent, 'My look');
  assert.equal(doc.querySelector('#step-integrations .note').textContent, 'Optional integrations can be changed any time in the Jarvis panel under Abilities → Connectors.');
  assert.equal(doc.querySelector('#step-secondbrain h1').textContent, 'Your second brain');
}

{ // 2. Panel sidebar and buttons translate live without mutating static HTML tests
  const { doc, api } = mount('../../../panel/index.html');
  assert.ok(doc.getElementById('jarvis-lang'), 'Panel has language selector');
  assert.equal(doc.getElementById('nav-general').textContent.trim(), 'Allgemein');
  api.setLang('ru');
  assert.equal(doc.getElementById('nav-general').textContent.trim(), 'Общие');
  api.setLang('en');
  assert.equal(doc.getElementById('nav-general').textContent.trim(), 'General');
}

{ // 3. Command Center mounts selector cleanly
  const { doc, api } = mount('../../../jarvis/command-center.html');
  assert.ok(doc.getElementById('jarvis-lang'), 'Command Center has language selector');
  api.setLang('ru');
  assert.match(doc.getElementById('graph-panel').textContent, /Граф ИИ-агентов/);
}

{ // 4. Onboarding permissions & voice download rows translate dynamically to German without clipping English gaps
  const { doc, api } = mount('../../../onboarding/index.html');
  const box = doc.getElementById('perm-rows');
  box.innerHTML = `
    <li><h2>Microphone</h2><p>So you can talk to me.</p><span>Allowed</span></li>
    <li><h2>My voice</h2><p title="One-time download, 670 MB. Speech stays on this PC.">One-time download, 670 MB. Speech stays on this PC.</p><button>Download</button></li>
    <li><h2>Edit files and run commands</h2><p>Off: I can look, never change.</p></li>
  `;
  api.applyAll('de');
  assert.equal(box.querySelectorAll('h2')[1].textContent, 'Meine Stimme');
  assert.equal(box.querySelectorAll('p')[0].textContent, 'Damit du mit mir sprechen kannst.');
  assert.equal(box.querySelector('span').textContent, 'Erlaubt');
  assert.equal(box.querySelector('button').textContent, 'Herunterladen');
  assert.equal(box.querySelectorAll('p')[1].textContent, 'Einmaliger Download (670 MB). Sprache bleibt auf diesem PC.');
  assert.equal(box.querySelectorAll('h2')[2].textContent, 'Dateien bearbeiten & Befehle ausführen');
  assert.equal(box.querySelectorAll('p')[2].textContent, 'Aus: Ich darf schauen, aber nichts verändern.');
  api.setLang('en');
  assert.equal(box.querySelector('button').textContent, 'Download');
}

{ // 5. Split .chat-w word spans (Getting to know you) and Send/placeholder translate cleanly across DE/RU/EN
  const { doc, api } = mount('../../../onboarding/index.html');
  const q = doc.getElementById('chat-q');
  q.innerHTML = '<span class="chat-w">Getting</span> <span class="chat-w">to</span> <span class="chat-w">know</span> <span class="chat-w">you</span>';
  const nextBtn = doc.getElementById('next');
  nextBtn.textContent = 'Send';
  const inp = doc.getElementById('chat-input');
  inp.setAttribute('placeholder', 'Waiting for AI response… (or Skip below)');
  api.applyAll('de');
  assert.equal(q.textContent.replace(/\s+/g, ' ').trim(), 'Ich lerne dich kennen');
  assert.equal(nextBtn.textContent, 'Senden');
  assert.equal(inp.getAttribute('placeholder'), 'Warte auf KI-Antwort… (oder unten überspringen)');
  api.setLang('ru');
  assert.equal(q.textContent.replace(/\s+/g, ' ').trim(), 'Знакомство с вами');
  assert.equal(nextBtn.textContent, 'Отправить');
  api.setLang('en');
  assert.equal(q.textContent.replace(/\s+/g, ' ').trim(), 'Getting to know you');
  assert.equal(nextBtn.textContent, 'Send');
}

{ // 6. Row tooltips (data-tip) translate too: Forget / Drop on the Memory page
  const { doc, api } = mount('../../../panel/index.html');
  const box = doc.getElementById('pane-memory');
  box.innerHTML = '<button data-tip="Forget" data-name="Forget" aria-label="Forget: a fact"></button><button data-tip="Drop" aria-label="Forget all 3 things I remember"></button>';
  api.applyAll('de');
  assert.equal(box.querySelector('button').dataset.tip, 'Vergessen');
  assert.equal(box.querySelectorAll('button')[1].dataset.tip, 'Verwerfen');
  assert.equal(box.querySelectorAll('button')[1].getAttribute('aria-label'), 'Alle 3 Dinge vergessen, die ich mir merke');
  api.setLang('ru');
  assert.equal(box.querySelector('button').dataset.tip, 'Забыть');
  api.setLang('en');
  assert.equal(box.querySelector('button').dataset.tip, 'Forget');
}

console.log('i18n tests: passed');

{ // 9. The overlay (desktop.html) loads i18n.js in manual mode: jarvisT for its own words, no picker, no watcher
  const html = fs.readFileSync(new URL('../../../desktop.html', import.meta.url), 'utf8');
  assert.match(html, /<script src="jarvis\/i18n\.js" data-manual><\/script>\s*<script src="jarvis\/core\.js">/);
  const w = parseHTML('<html><body></body></html>');
  const store = new Map();
  let watched = false;
  const ctx = {
    window: null, document: w.document, NodeFilter: w.window.NodeFilter,
    MutationObserver: class { observe() { watched = true; } },
    localStorage: { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v) },
  };
  ctx.window = ctx;
  Object.defineProperty(w.document, 'currentScript', { value: { hasAttribute: (a) => a === 'data-manual' } });
  vm.runInContext(i18nJs, vm.createContext(ctx));
  assert.equal(watched, false);
  assert.equal(w.document.getElementById('jarvis-lang'), null);
  const t = ctx.jarvisT;
  assert.equal(t('Listening…'), 'Hört zu…');
  assert.equal(t('Listening'), 'Hört zu'); // not the panel page's "Zuhören & Mikro"
  assert.equal(t('Live · Listening… tap Ctrl+Alt or Esc to hang up'), 'Live · Hört zu… Ctrl+Alt oder Esc tippen zum Auflegen');
  assert.equal(t('Reading example.com'), 'Liest example.com');
  assert.equal(t("Couldn't finish: something went wrong"), 'Nicht geschafft: etwas ist schiefgelaufen');
  assert.equal(t('Stop Website draft'), 'Website draft stoppen');
  assert.equal(t('Some reply the model wrote'), 'Some reply the model wrote');
  store.set('jarvis.uiLang', 'en');
  assert.equal(t('Listening…'), 'Listening…');
}

{ // 10. The desktop HUD is German; in English its fixed words come back through EN_BACK
  const { doc, api } = mount('../../../jarvis/live-wallpaper.html');
  api.setLang('en');
  assert.equal(doc.querySelector('.wf-opt[data-wf="viz_brain"] span').textContent, 'Brain (3D)');
  assert.equal(doc.getElementById('hud-event').textContent, 'A2A bus: ready');
  api.setLang('de');
  assert.equal(doc.getElementById('hud-event').textContent, 'A2A Bus: Bereit');
}
