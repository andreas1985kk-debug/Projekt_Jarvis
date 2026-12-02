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
  assert.equal(doc.querySelector('#step-welcome h2').textContent, 'Mein Aussehen');
  assert.equal(doc.querySelector('#step-secondbrain h1').textContent, 'Dein Second Brain (Wissens-Ordner)');
  api.setLang('ru');
  assert.equal(doc.querySelector('#step-welcome h2').textContent, 'Мой облик');
  assert.equal(doc.querySelector('#step-secondbrain h1').textContent, 'Ваш Второй мозг');
  api.setLang('en');
  assert.equal(doc.querySelector('#step-welcome h2').textContent, 'My look');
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

console.log('i18n tests: passed');
