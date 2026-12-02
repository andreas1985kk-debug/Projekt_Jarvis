// Zero-token repository indexer (`RepoMapIndex`) for JS/MJS/TS/Rust/Python -> `REPO_MAP.md`.
// Pure parsing helpers separated from filesystem traversal so tests run fast and deterministically.
import fs from 'node:fs';
import nodePath from 'node:path';

export const DEFAULT_IGNORE = new Set([
  'node_modules', '.git', '.specify', '.agents', 'target', 'dist', 'build', 'coverage', '.cargo-target',
]);
const SYNC_RE = /(<!-- JARVIS_DOC_SYNC_START -->)[\s\S]*?(<!-- JARVIS_DOC_SYNC_END -->)/;
export const SUPPORTED_EXTS = new Set(['.js', '.mjs', '.cjs', '.jsx', '.ts', '.tsx', '.rs', '.py']);
const slash = (p) => String(p ?? '').replace(/\\/g, '/');

function lineOf(src, offset) {
  let n = 1;
  for (let i = 0; i < offset; i++) if (src.charCodeAt(i) === 10) n++;
  return n;
}

function addExport(out, seen, symbol, line) {
  if (!symbol || seen.has(`${symbol}:${line}`)) return;
  seen.add(`${symbol}:${line}`);
  out.push({ symbol, line });
}

/** Extract imports and exported/top-level symbols from source without calling any LLM. */
export function extractSymbols(source, ext) {
  const src = String(source ?? '');
  const imports = [], exports = [], seenExp = new Set(), seenImp = new Set();
  const addImp = (m) => { if (m && !seenImp.has(m)) { seenImp.add(m); imports.push(m); } };

  if (['.js', '.mjs', '.cjs', '.jsx', '.ts', '.tsx'].includes(ext)) {
    for (const m of src.matchAll(/\bimport\s+(?:[\s\S]*?\s+from\s+)?['"]([^'"]+)['"]/g)) addImp(m[1]);
    for (const m of src.matchAll(/\brequire\(\s*['"]([^'"]+)['"]\s*\)/g)) addImp(m[1]);
    for (const m of src.matchAll(/^[ \t]*export\s+(?:default\s+)?(?:async\s+)?(?:function\*?|class|const|let|var|type|interface|enum)\s+([A-Za-z_$][\w$]*)/gm)) {
      addExport(exports, seenExp, m[1], lineOf(src, m.index));
    }
    for (const m of src.matchAll(/^[ \t]*export\s*\{([^}]+)\}/gm)) {
      const ln = lineOf(src, m.index);
      for (const part of m[1].split(',')) {
        const name = part.trim().split(/\s+as\s+/).pop().trim();
        addExport(exports, seenExp, name, ln);
      }
    }
  } else if (ext === '.rs') {
    for (const m of src.matchAll(/^[ \t]*(?:pub\s+)?(?:use|mod)\s+([^;]+);/gm)) addImp(m[1].trim());
    for (const m of src.matchAll(/^[ \t]*pub(?:\([^)]*\))?\s+(?:async\s+)?(?:fn|struct|enum|trait|type|const|static|mod)\s+([A-Za-z_]\w*)/gm)) {
      addExport(exports, seenExp, m[1], lineOf(src, m.index));
    }
  } else if (ext === '.py') {
    for (const m of src.matchAll(/^[ \t]*import\s+([A-Za-z_][\w.]*)/gm)) addImp(m[1]);
    for (const m of src.matchAll(/^[ \t]*from\s+([A-Za-z_.][\w.]*)\s+import\b/gm)) addImp(m[1]);
    for (const m of src.matchAll(/^(?:async\s+def|def|class)\s+([A-Za-z_]\w*)/gm)) {
      addExport(exports, seenExp, m[1], lineOf(src, m.index));
    }
  }
  return { imports, exports };
}

/** Recursively collect indexed source file paths relative to `rootDir` (POSIX separators). */
export function collectRepoFiles(rootDir, { ignore = DEFAULT_IGNORE, extensions = SUPPORTED_EXTS } = {}) {
  const root = nodePath.resolve(rootDir);
  const out = [];
  function walk(dir, relBase) {
    let entries;
    try { entries = fs.readdirSync(dir, { withFileTypes: true }); } catch { return; }
    entries.sort((a, b) => a.name.localeCompare(b.name));
    for (const ent of entries) {
      if (ent.isSymbolicLink() || ignore.has(ent.name)) continue;
      const rel = relBase ? `${relBase}/${ent.name}` : ent.name;
      const full = nodePath.join(dir, ent.name);
      if (ent.isDirectory()) walk(full, rel);
      else if (ent.isFile() && !ent.name.endsWith('.bundle.js') && extensions.has(nodePath.extname(ent.name).toLowerCase())) out.push(slash(rel));
    }
  }
  walk(root, '');
  return out;
}

/** Build structured `RepoMapIndex` over `rootDir`. */
export function buildRepoMapIndex(rootDir, opts = {}) {
  const root = nodePath.resolve(rootDir);
  const relFiles = collectRepoFiles(root, opts);
  const files = relFiles.map((file) => {
    const raw = fs.readFileSync(nodePath.join(root, file), 'utf8');
    const { exports, imports } = extractSymbols(raw, nodePath.extname(file).toLowerCase());
    const lines = raw === '' ? 0 : raw.split(/\r?\n/).length;
    return { file, lines, exports, imports };
  });
  return { rootDir: slash(root), generatedAt: new Date().toISOString(), fileCount: files.length, files };
}

/** Format `RepoMapIndex` into compact, grep-friendly `REPO_MAP.md`. */
export function renderRepoMapMarkdown(index) {
  const out = [
    '# REPO_MAP.md',
    '',
    `Generated: ${index.generatedAt} | Files: ${index.fileCount}`,
    '',
  ];
  for (const f of index.files) {
    const exps = f.exports.length ? f.exports.map((e) => `${e.symbol}:${e.line}`).join(', ') : '-';
    const imps = f.imports.length ? ` | imports: ${f.imports.join(', ')}` : '';
    out.push(`- \`${f.file}\` (${f.lines}L) — exports: ${exps}${imps}`);
  }
  return out.join('\n') + '\n';
}

/** Generate and write `REPO_MAP.md` (and auto-sync `docs/JARVIS_SYSTEM_DOKUMENTATION.html` when present) atomically. */
export function writeRepoMap(rootDir, outFile = nodePath.join(rootDir, 'REPO_MAP.md'), opts = {}) {
  const index = buildRepoMapIndex(rootDir, opts);
  const markdown = renderRepoMapMarkdown(index);
  fs.mkdirSync(nodePath.dirname(outFile), { recursive: true });
  const tmp = `${outFile}.tmp-${process.pid}`;
  fs.writeFileSync(tmp, markdown, 'utf8');
  fs.renameSync(tmp, outFile);
  const docSynced = opts.syncDocs === false ? null : syncProjectDoc(rootDir, index, opts.docFile);
  return { outFile, index, markdown, docSynced };
}

/** Synchronize `docs/JARVIS_SYSTEM_DOKUMENTATION.html` live telemetry & module inventory automatically without LLM tokens. */
export function syncProjectDoc(rootDir, index, docFile = nodePath.join(rootDir, 'docs', 'JARVIS_SYSTEM_DOKUMENTATION.html')) {
  if (!fs.existsSync(docFile)) return null;
  const html = fs.readFileSync(docFile, 'utf8');
  if (!SYNC_RE.test(html)) return null;
  let app = { productName: 'Projekt Jarvis KI-Hub', version: '0.8.0' };
  try {
    const tc = JSON.parse(fs.readFileSync(nodePath.join(rootDir, 'showcase/tauri/src-tauri/tauri.conf.json'), 'utf8'));
    app = { productName: tc.productName || app.productName, version: tc.version || app.version };
  } catch { /* minimal fixture fallback */ }
  const testDir = nodePath.join(rootDir, 'showcase/tauri/sidecar/test');
  const tests = fs.existsSync(testDir) ? fs.readdirSync(testDir).filter((f) => f.endsWith('.test.mjs')).length : 0;
  const boardDir = nodePath.join(rootDir, 'projects/board');
  const boardCards = fs.existsSync(boardDir) ? fs.readdirSync(boardDir).filter((f) => f.endsWith('.json')) : [];
  const totalLines = index.files.reduce((s, f) => s + f.lines, 0);
  const layers = {
    rust: index.files.filter((f) => f.file.startsWith('showcase/tauri/src-tauri/')).length,
    sidecar: index.files.filter((f) => f.file.startsWith('showcase/tauri/sidecar/') && !f.file.includes('/test/')).length,
    ui: index.files.filter((f) => f.file.startsWith('showcase/jarvis/') || f.file.startsWith('showcase/panel/') || f.file.startsWith('showcase/onboarding/')).length,
    tests,
  };
  const modules = index.files.filter((f) => !f.file.includes('/test/')).map((f) => ({
    file: f.file, lines: f.lines, exports: f.exports.map((e) => e.symbol).slice(0, 12), imports: f.imports.slice(0, 8),
  }));
  const payload = { productName: app.productName, version: app.version, generatedAt: index.generatedAt, fileCount: index.fileCount, totalLines, layers, boardCards, modules };
  const metaLine = `Stand (Auto-Sync): ${index.generatedAt} · Version ${app.version} · ${index.fileCount} Quelldateien (${totalLines} Zeilen) · ${layers.sidecar} Sidecar-Module · ${layers.ui} UI-Skripte · ${layers.rust} Rust-Dateien · ${tests} Test-Suiten`;
  const next = html.replace(SYNC_RE, `$1\n<p id="jarvis-sync-meta" class="sync-meta">${metaLine}</p>\n<script id="jarvis-live-sync" type="application/json">${JSON.stringify(payload).replace(/<\/script/gi, '<\\/script')}</script>\n$2`);
  const tmp = `${docFile}.tmp-${process.pid}`;
  fs.writeFileSync(tmp, next, 'utf8');
  fs.renameSync(tmp, docFile);
  return { docFile, metaLine, payload };
}

/** Count non-empty, non-comment core logic lines in JS/MJS/TS source (`T024`). */
export const countCoreLines = (source) => String(source ?? '').split(/\r?\n/)
  .filter((l) => { const t = l.trim(); return t && !t.startsWith('//') && !t.startsWith('/*') && !t.startsWith('*'); }).length;

/** Audit modular line limits across newly created Sidecar/UI modules (`~180` core lines target). */
export function auditModuleSizes(filePaths, { maxCoreLines = 180 } = {}) {
  const results = filePaths.filter((p) => fs.existsSync(p)).map((file) => {
    const coreLines = countCoreLines(fs.readFileSync(file, 'utf8'));
    return { file: slash(file), coreLines, ok: coreLines <= maxCoreLines };
  });
  return { ok: results.every((r) => r.ok), warnings: results.filter((r) => !r.ok), results };
}
