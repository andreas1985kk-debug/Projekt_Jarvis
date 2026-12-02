// Unit tests for the zero-token RepoMapIndex generator (repo-map.mjs). Run: node test/repo-map.test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { buildRepoMapIndex, extractSymbols, renderRepoMapMarkdown, writeRepoMap } from '../repo-map.mjs';

const sampleJs = [
  "import { writeJson } from './store.mjs';",
  "import z from 'zod';",
  '',
  'export const VERSION = 1;',
  'export async function dispatchCard(card) {',
  '  return card;',
  '}',
  'export class BusRouter {}',
  'const helper = 42;',
  'export { helper };',
].join('\n');

const jsInfo = extractSymbols(sampleJs, '.mjs');
assert.deepEqual(jsInfo.imports, ['./store.mjs', 'zod']);
assert.deepEqual(jsInfo.exports, [
  { symbol: 'VERSION', line: 4 },
  { symbol: 'dispatchCard', line: 5 },
  { symbol: 'BusRouter', line: 8 },
  { symbol: 'helper', line: 10 },
]);

const sampleRs = [
  'use tauri::Manager;',
  'mod sidecar;',
  '',
  'pub struct WindowConfig {',
  '  pub width: u32,',
  '}',
  'pub async fn open_command_center() {}',
].join('\n');

const rsInfo = extractSymbols(sampleRs, '.rs');
assert.deepEqual(rsInfo.imports, ['tauri::Manager', 'sidecar']);
assert.deepEqual(rsInfo.exports, [
  { symbol: 'WindowConfig', line: 4 },
  { symbol: 'open_command_center', line: 7 },
]);

const samplePy = [
  'import json',
  'from pathlib import Path',
  '',
  'def build_index(root):',
  '    def inner_helper():',
  '        pass',
  '    return []',
  '',
  'class Scanner:',
  '    pass',
].join('\n');

const pyInfo = extractSymbols(samplePy, '.py');
assert.deepEqual(pyInfo.imports, ['json', 'pathlib']);
assert.deepEqual(pyInfo.exports, [
  { symbol: 'build_index', line: 4 },
  { symbol: 'Scanner', line: 9 },
]);

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'jarvis-repomap-'));
try {
  fs.mkdirSync(path.join(tmp, 'src'), { recursive: true });
  fs.mkdirSync(path.join(tmp, 'node_modules', 'pkg'), { recursive: true });
  fs.mkdirSync(path.join(tmp, '.git'), { recursive: true });
  fs.writeFileSync(path.join(tmp, 'src', 'index.ts'), "import { run } from './worker';\nexport function bootJarvis() {}\n");
  fs.writeFileSync(path.join(tmp, 'src', 'worker.rs'), 'pub fn run() {}\n');
  fs.writeFileSync(path.join(tmp, 'node_modules', 'pkg', 'index.js'), 'export const ignoreMe = true;\n');
  fs.writeFileSync(path.join(tmp, '.git', 'hooks.js'), 'export const ignoreGit = true;\n');

  const index = buildRepoMapIndex(tmp);
  assert.equal(index.fileCount, 2);
  assert.deepEqual(index.files.map((f) => f.file), ['src/index.ts', 'src/worker.rs']);
  const md = renderRepoMapMarkdown(index);
  assert.match(md, /# REPO_MAP\.md/);
  assert.match(md, /src\/index\.ts/);
  assert.match(md, /bootJarvis:2/);
  assert.doesNotMatch(md, /ignoreMe/);

  const outFile = path.join(tmp, 'REPO_MAP.md');
  const htmlDoc = path.join(tmp, 'docs', 'JARVIS_SYSTEM_DOKUMENTATION.html');
  fs.mkdirSync(path.dirname(htmlDoc), { recursive: true });
  fs.writeFileSync(htmlDoc, '<html><body><!-- JARVIS_DOC_SYNC_START -->stale<!-- JARVIS_DOC_SYNC_END --></body></html>');
  const res = writeRepoMap(tmp, outFile);
  assert.equal(res.outFile, outFile);
  assert.equal(fs.readFileSync(outFile, 'utf8'), res.markdown);
  assert.ok(res.docSynced, 'writeRepoMap syncs docs/JARVIS_SYSTEM_DOKUMENTATION.html when markers exist');
  const syncedHtml = fs.readFileSync(htmlDoc, 'utf8');
  assert.match(syncedHtml, /jarvis-live-sync/);
  assert.match(syncedHtml, /src\/index\.ts/);
} finally {
  fs.rmSync(tmp, { recursive: true, force: true });
}

console.log('repo-map tests: passed');
