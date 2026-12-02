// Windows-hardened Git worktree manager: isolated feature branches, shared CARGO_TARGET_DIR,
// NTFS junctions for node_modules, active child-process teardown, and non-destructive MergeDryRun.
import { execFile } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { promisify } from 'node:util';
import { writeRepoMap } from './repo-map.mjs';

const execFileAsync = promisify(execFile);
const slash = (p) => String(p ?? '').replace(/\\/g, '/');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function git(args, cwd) {
  const { stdout, stderr } = await execFileAsync('git', args, { cwd, encoding: 'utf8', windowsHide: true });
  return { stdout: stdout ?? '', stderr: stderr ?? '' };
}

/** The one folder card worktrees live in: beside the repo, never inside it. */
const worktreeHome = (repoRoot) => path.join(path.dirname(path.resolve(repoRoot)), 'jarvis-worktrees');

/** `true` only for a card worktree folder of `repoRoot`: teardown deletes it and kills what runs there. */
export const isOwnWorktree = (repoRoot, p) => {
  if (!p) return false;
  const [a, b] = [path.dirname(path.resolve(String(p))), worktreeHome(repoRoot)];
  return process.platform === 'win32' ? a.toLowerCase() === b.toLowerCase() : a === b;
};

/** Compute branch, isolated folder outside repo root, and shared Cargo target directory. */
export function worktreeSpec({ cardId, title = '', repoRoot, baseBranch = 'main', cargoTargetDir } = {}) {
  const root = path.resolve(repoRoot);
  const slug = String(title || cardId).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'task';
  const worktreePath = path.join(worktreeHome(root), String(cardId));
  const targetDir = cargoTargetDir || process.env.CARGO_TARGET_DIR || path.join(root, '.cargo-target');
  return { cardId: String(cardId), baseBranch, branch: `feat/${cardId}-${slug}`, worktreePath, cargoTargetDir: targetDir };
}

const NM_RELS = [path.join('showcase', 'tauri', 'sidecar', 'node_modules'), 'node_modules'];

function linkNodeModules(repoRoot, worktreePath) {
  let mode = 'none';
  const nodePaths = [];
  for (const rel of NM_RELS) {
    const src = path.join(repoRoot, rel);
    const dst = path.join(worktreePath, rel);
    if (!fs.existsSync(src)) continue;
    nodePaths.push(src);
    if (fs.existsSync(dst)) continue;
    fs.mkdirSync(path.dirname(dst), { recursive: true });
    try {
      fs.symlinkSync(src, dst, process.platform === 'win32' ? 'junction' : 'dir');
      mode = process.platform === 'win32' ? 'junction' : 'symlink';
    } catch (err) {
      if (err?.code !== 'EPERM') throw err;
      if (mode === 'none') mode = 'node_path';
    }
  }
  return { mode, nodePaths };
}

function unlinkNodeModules(worktreePath) {
  for (const rel of NM_RELS) {
    const dst = path.join(worktreePath, rel);
    try {
      if (!fs.lstatSync(dst).isSymbolicLink()) continue;
      try { fs.unlinkSync(dst); } catch { fs.rmdirSync(dst); }
    } catch {}
  }
}

/** Create isolated Git worktree + feature branch, link node_modules, and write REPO_MAP.md. */
export async function setupWorktree(opts) {
  const root = path.resolve(opts.repoRoot);
  const spec = worktreeSpec(opts);
  fs.mkdirSync(path.dirname(spec.worktreePath), { recursive: true });
  await git(['worktree', 'add', '-b', spec.branch, spec.worktreePath, spec.baseBranch], root);
  const baseCommit = (await git(['rev-parse', spec.baseBranch], root)).stdout.trim();
  const { mode, nodePaths } = linkNodeModules(root, spec.worktreePath);
  writeRepoMap(spec.worktreePath, path.join(spec.worktreePath, 'REPO_MAP.md'));
  const env = { ...process.env, CARGO_TARGET_DIR: spec.cargoTargetDir };
  if (mode === 'node_path' && nodePaths.length) env.NODE_PATH = nodePaths.join(path.delimiter);
  return { ...spec, baseCommit, linkedModulesMode: mode, env };
}

/** Run non-destructive merge check (`git merge-tree --write-tree`) against `baseBranch`. */
export async function mergeDryRun({ repoRoot, worktreePath, baseBranch = 'main' }) {
  const root = path.resolve(repoRoot);
  const head = (await git(['rev-parse', 'HEAD'], worktreePath)).stdout.trim();
  try {
    const { stdout } = await execFileAsync('git', ['merge-tree', '--write-tree', baseBranch, head], { cwd: root, encoding: 'utf8', windowsHide: true });
    return { clean: true, conflicts: [], tree: stdout.trim() };
  } catch (err) {
    const text = `${err.stdout ?? ''}\n${err.stderr ?? ''}`;
    const files = new Set();
    for (const m of text.matchAll(/^CONFLICT\s+\([^)]+\):[^\n]*?\bin\s+(.+)$/gm)) files.add(m[1].trim());
    for (const m of text.matchAll(/^\d+\s+[0-9a-f]+\s+[123]\t(.+)$/gm)) files.add(m[1].trim());
    const conflicts = [...files];
    if (!conflicts.length) conflicts.push(text.trim() || 'merge conflict');
    return { clean: false, conflicts, tree: null };
  }
}

/** Terminate background child processes whose command line references `worktreePath`. */
export async function defaultKillWorktreePids(worktreePath) {
  const norm = path.resolve(worktreePath);
  if (process.platform === 'win32') {
    const script = [
      `$t = [Regex]::Escape($env:JARVIS_WT_TARGET);`,
      `$t2 = [Regex]::Escape(($env:JARVIS_WT_TARGET -replace '\\\\', '/'));`,
      `Get-CimInstance Win32_Process | Where-Object { $_.ProcessId -ne $PID -and $_.CommandLine -and ($_.CommandLine -match $t -or $_.CommandLine -match $t2) } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }`,
    ].join(' ');
    await execFileAsync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', script], {
      env: { ...process.env, JARVIS_WT_TARGET: norm }, windowsHide: true,
    }).catch(() => {});
  } else {
    await execFileAsync('pkill', ['-f', slash(norm)]).catch(() => {});
  }
}

/** Stop processes holding worktree locks, remove the worktree with retries, and prune metadata. */
export async function teardownWorktree({ repoRoot, worktreePath, killWorktreePids = defaultKillWorktreePids, retries = 3 } = {}) {
  const root = path.resolve(repoRoot);
  if (!isOwnWorktree(root, worktreePath)) throw new Error(`Refusing to remove ${worktreePath}: not a card worktree of ${root}`);
  await Promise.resolve(killWorktreePids(worktreePath));
  unlinkNodeModules(worktreePath);
  for (let i = 0; i < retries; i++) {
    try { await git(['worktree', 'remove', '--force', worktreePath], root); break; }
    catch { await sleep(150 * (i + 1)); }
  }
  for (let i = 0; i < retries && fs.existsSync(worktreePath); i++) {
    try { fs.rmSync(worktreePath, { recursive: true, force: true }); }
    catch { await sleep(150 * (i + 1)); }
  }
  await git(['worktree', 'prune'], root);
  return { removed: !fs.existsSync(worktreePath), worktreePath };
}
