// Unit tests for isolated git worktree lifecycle helpers (worktree.mjs). Run: node test/worktree.test.mjs
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { mergeDryRun, setupWorktree, teardownWorktree, worktreeSpec } from '../worktree.mjs';

const slash = (p) => p.replace(/\\/g, '/');
const git = (cwd, ...args) => execFileSync('git', args, { cwd, encoding: 'utf8' }).trim();

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'jarvis-worktree-'));
const repoRoot = path.join(tmp, 'repo');
const sidecarDir = path.join(repoRoot, 'showcase', 'tauri', 'sidecar');
const cargoTargetDir = path.join(tmp, 'cargo-target');

try {
  fs.mkdirSync(path.join(sidecarDir, 'node_modules', 'fake-pkg'), { recursive: true });
  fs.writeFileSync(path.join(sidecarDir, 'node_modules', 'fake-pkg', 'index.js'), 'export const pkg = 1;\n');
  fs.writeFileSync(path.join(sidecarDir, 'index.mjs'), 'export const boot = () => 1;\n');
  fs.writeFileSync(path.join(repoRoot, '.gitignore'), 'node_modules/\nREPO_MAP.md\n');

  git(repoRoot, 'init', '-b', 'main');
  git(repoRoot, 'config', 'user.email', 'test@jarvis.local');
  git(repoRoot, 'config', 'user.name', 'Jarvis Test');
  git(repoRoot, 'add', '.');
  git(repoRoot, 'commit', '-m', 'chore: init');

  const spec = worktreeSpec({ cardId: 'card-42', title: 'Add Auth Flow', repoRoot, cargoTargetDir });
  assert.equal(spec.branch, 'feat/card-42-add-auth-flow');
  assert.equal(spec.worktreePath, path.join(tmp, 'jarvis-worktrees', 'card-42'));
  assert.equal(spec.cargoTargetDir, cargoTargetDir);

  const setup = await setupWorktree({ cardId: 'card-42', title: 'Add Auth Flow', repoRoot, cargoTargetDir });
  assert.equal(setup.branch, spec.branch);
  assert.equal(setup.worktreePath, spec.worktreePath);
  assert.equal(setup.env.CARGO_TARGET_DIR, cargoTargetDir);
  assert.equal(git(setup.worktreePath, 'branch', '--show-current'), spec.branch);

  const linkedModules = path.join(setup.worktreePath, 'showcase', 'tauri', 'sidecar', 'node_modules');
  if (setup.linkedModulesMode === 'node_path') {
    assert.ok(String(setup.env.NODE_PATH || '').includes('node_modules'));
  } else {
    assert.equal(fs.lstatSync(linkedModules).isSymbolicLink(), true);
    assert.equal(fs.existsSync(path.join(linkedModules, 'fake-pkg', 'index.js')), true);
  }

  const repoMap = fs.readFileSync(path.join(setup.worktreePath, 'REPO_MAP.md'), 'utf8');
  assert.match(repoMap, /# REPO_MAP\.md/);
  assert.match(repoMap, /showcase\/tauri\/sidecar\/index\.mjs/);

  const mainHeadBefore = git(repoRoot, 'rev-parse', 'main');
  fs.writeFileSync(path.join(setup.worktreePath, 'feature.mjs'), 'export const ok = true;\n');
  git(setup.worktreePath, 'add', 'feature.mjs');
  git(setup.worktreePath, 'commit', '-m', 'feat: clean change');

  const clean = await mergeDryRun({ repoRoot, worktreePath: setup.worktreePath, baseBranch: 'main' });
  assert.equal(clean.clean, true);
  assert.deepEqual(clean.conflicts, []);
  assert.equal(git(repoRoot, 'rev-parse', 'main'), mainHeadBefore);
  assert.equal(fs.existsSync(path.join(repoRoot, 'feature.mjs')), false);

  fs.writeFileSync(path.join(sidecarDir, 'index.mjs'), 'export const boot = () => 2;\n');
  git(repoRoot, 'add', 'showcase/tauri/sidecar/index.mjs');
  git(repoRoot, 'commit', '-m', 'main: diverge');

  fs.writeFileSync(path.join(setup.worktreePath, 'showcase', 'tauri', 'sidecar', 'index.mjs'), 'export const boot = () => 3;\n');
  git(setup.worktreePath, 'add', 'showcase/tauri/sidecar/index.mjs');
  git(setup.worktreePath, 'commit', '-m', 'feat: conflict');

  const conflict = await mergeDryRun({ repoRoot, worktreePath: setup.worktreePath, baseBranch: 'main' });
  assert.equal(conflict.clean, false);
  assert.ok(conflict.conflicts.length > 0);
  assert.ok(conflict.conflicts.some((c) => String(c).includes('index.mjs')));
  assert.equal(git(repoRoot, 'status', '--porcelain'), '');

  // Only a card worktree of this repo is ever deleted (and its processes killed), never a path from a card file.
  await assert.rejects(() => teardownWorktree({ repoRoot, worktreePath: repoRoot, killWorktreePids: () => assert.fail('killed') }), /Refusing/);
  await assert.rejects(() => teardownWorktree({ repoRoot, worktreePath: os.homedir(), killWorktreePids: () => assert.fail('killed') }), /Refusing/);
  let killCalls = 0;
  await teardownWorktree({
    repoRoot,
    worktreePath: setup.worktreePath,
    killWorktreePids: (target) => {
      killCalls += 1;
      assert.ok(target);
    },
  });
  assert.equal(killCalls, 1);
  assert.equal(fs.existsSync(setup.worktreePath), false);
  assert.equal(git(repoRoot, 'worktree', 'list', '--porcelain').includes(slash(setup.worktreePath)), false);

  const setup2 = await setupWorktree({ cardId: 'card-43', title: 'Default Cleanup', repoRoot });
  assert.equal(fs.existsSync(setup2.worktreePath), true);
  await teardownWorktree({ repoRoot, worktreePath: setup2.worktreePath });
  assert.equal(fs.existsSync(setup2.worktreePath), false);
  const worktrees = git(repoRoot, 'worktree', 'list', '--porcelain').match(/^worktree /gm) ?? [];
  assert.equal(worktrees.length, 1);
} finally {
  fs.rmSync(tmp, { recursive: true, force: true });
}

console.log('worktree tests: passed');
