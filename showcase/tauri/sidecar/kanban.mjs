// Git-backed Kanban card store, strict state machine (`maxRetries: 3`), and human-only `review -> done` gate.
import { execFile } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';
import { z } from 'zod';
import { createContextMonitor } from './context-monitor.mjs';
import { buildEmergencyHandoff, syncHandoffFiles } from './handoff-packer.mjs';
import { ASK, BLOCK, classifyCommand, findChangedTestFiles } from './safety.mjs';
import { isOwnWorktree, mergeDryRun, setupWorktree, teardownWorktree } from './worktree.mjs';

const execFileAsync = promisify(execFile);

export const CARD_STATUSES = ['ready', 'in_progress', 'handoff', 'verify', 'merge_dry_run', 'review', 'blocked', 'done'];
const HUMAN_ACTORS = new Set(['user_click', 'user_voice']);
const CARD_ID = /^TASK-[0-9]{3,}$/;

const CreateSchema = z.object({
  id: z.string().regex(CARD_ID),
  title: z.string().min(1).max(120),
  goal: z.string().min(1).max(2000),
  acceptanceCriteria: z.array(z.string().min(1)).min(1),
  assignedChain: z.array(z.string().min(1)).min(1).default(['claude', 'codex', 'gemini', 'ollama']),
  verifyCommands: z.array(z.string().min(1)).min(1).default(['node test/run.mjs']),
});

const cardFile = (id, boardDir) => {
  if (!CARD_ID.test(String(id))) throw new Error(`Invalid card id: ${String(id).slice(0, 40)}`);
  return path.join(boardDir, `${id}.json`);
};

function writeCardAtomic(card, boardDir) {
  fs.mkdirSync(boardDir, { recursive: true });
  const target = cardFile(card.id, boardDir);
  const tmp = `${target}.tmp-${process.pid}`;
  fs.writeFileSync(tmp, JSON.stringify(card, null, 2) + '\n', 'utf8');
  fs.renameSync(tmp, target);
  return card;
}

/** Validate input and persist a new `KanbanCard` with immutable verify constraints. */
export async function createCard(input, boardDir = 'projects/board') {
  const v = CreateSchema.parse(input);
  const card = {
    id: v.id, title: v.title, status: 'ready', goal: v.goal,
    acceptanceCriteria: v.acceptanceCriteria, assignedChain: v.assignedChain, activeAgent: null,
    // Never from the input: executeBoardCard sets it, and approval deletes this folder.
    worktree: { branch: '', path: '', baseCommit: '', lastCommit: '' },
    scope: input.scope ?? { touchedFiles: [], doNotTouch: [] },
    handoff: null,
    verify: {
      commands: v.verifyCommands, immutableByAgent: true, maxRetries: 3,
      attempts: 0, lastErrorLog: '', changedTestFiles: [],
    },
  };
  return writeCardAtomic(card, boardDir);
}

/** Load one `KanbanCard` from `boardDir`. */
export async function loadCard(id, boardDir = 'projects/board') {
  return JSON.parse(fs.readFileSync(cardFile(id, boardDir), 'utf8'));
}

/** List all `KanbanCard` files currently stored in `boardDir`. */
export async function listCards(boardDir = 'projects/board') {
  if (!fs.existsSync(boardDir)) return [];
  return fs.readdirSync(boardDir).filter((f) => /^TASK-[0-9]{3,}\.json$/.test(f)).sort()
    .map((f) => JSON.parse(fs.readFileSync(path.join(boardDir, f), 'utf8')));
}

function nextChainAgent(card) {
  const idx = card.assignedChain.indexOf(card.activeAgent);
  return idx >= 0 && idx + 1 < card.assignedChain.length ? card.assignedChain[idx + 1] : card.assignedChain[0] ?? null;
}

/** Execute a validated Kanban state transition matching `contracts/kanban-state-machine.md`. */
export async function transitionCard(id, targetStatus, opts = {}, boardDir = 'projects/board') {
  const c = await loadCard(id, boardDir);
  const from = c.status;

  if (from === 'ready' && targetStatus === 'in_progress') {
    c.status = 'in_progress';
    c.activeAgent = opts.agentId || c.assignedChain[0] || null;
  } else if (from === 'in_progress' && targetStatus === 'handoff') {
    c.status = 'handoff';
    if (opts.handoff) c.handoff = opts.handoff;
  } else if (from === 'handoff' && targetStatus === 'in_progress') {
    c.status = 'in_progress';
    c.activeAgent = opts.agentId || nextChainAgent(c);
  } else if (from === 'in_progress' && targetStatus === 'verify') {
    if (opts.passed === true) {
      c.status = 'merge_dry_run';
    } else if (opts.passed === false) {
      c.verify.attempts += 1;
      c.verify.lastErrorLog = String(opts.errorLog ?? '');
      c.status = c.verify.attempts >= c.verify.maxRetries ? 'blocked' : 'in_progress';
    } else {
      c.status = 'verify';
    }
  } else if (from === 'verify' && (targetStatus === 'in_progress' || targetStatus === 'blocked' || targetStatus === 'merge_dry_run')) {
    if (targetStatus === 'in_progress') { c.verify.attempts += 1; c.verify.lastErrorLog = String(opts.errorLog ?? ''); }
    c.status = targetStatus === 'in_progress' && c.verify.attempts >= c.verify.maxRetries ? 'blocked' : targetStatus;
  } else if (from === 'blocked' && targetStatus === 'in_progress') {
    if (!opts.userHint && !opts.manualSwitch) throw new Error('Resuming a blocked card requires userHint or manualSwitch');
    c.status = 'in_progress';
    if (opts.manualSwitch) c.activeAgent = opts.manualSwitch;
  } else if (from === 'merge_dry_run' && (targetStatus === 'merge_dry_run' || targetStatus === 'review' || targetStatus === 'in_progress')) {
    if (opts.conflict || targetStatus === 'in_progress') {
      c.status = 'in_progress';
    } else {
      c.verify.changedTestFiles = findChangedTestFiles(opts.changedFiles ?? []);
      c.status = 'review';
    }
  } else if (from === 'review' && targetStatus === 'done') {
    if (!HUMAN_ACTORS.has(opts.actor)) throw new Error('review -> done requires human approval (user_click or user_voice)');
    c.status = 'done';
    c.activeAgent = null;
  } else {
    throw new Error(`Invalid Kanban transition: ${from} -> ${targetStatus}`);
  }

  return writeCardAtomic(c, boardDir);
}

// Verify commands come from the board page, so they get run_command's checks: BLOCK never runs, ASK needs a yes.
async function defaultRunCommand(cmd, { cwd, env, confirm }) {
  const v = classifyCommand(cmd, os.homedir(), { exists: fs.existsSync, cwd });
  if (v.level === BLOCK) throw new Error(`Blocked for safety: ${v.reason}`);
  if (v.level === ASK && !(await confirm?.(cmd, v.reason))) throw new Error(`Verify command not allowed: ${cmd}`);
  const [bin, args, opts] = process.platform === 'win32'
    ? ['cmd.exe', ['/d', '/s', '/c', `"${cmd}"`], { windowsVerbatimArguments: true }]
    : ['/bin/sh', ['-lc', cmd], {}];
  try {
    const { stdout, stderr } = await execFileAsync(bin, args, { ...opts, cwd, env, windowsHide: true });
    return { ok: true, output: `${stdout ?? ''}${stderr ?? ''}`.trim() };
  } catch (err) {
    return { ok: false, output: `${err.stdout ?? ''}\n${err.stderr ?? ''}\n${err.message}`.trim() };
  }
}

async function gitChangedFiles(wt, base) {
  if (!wt || !base) return [];
  try {
    const { stdout } = await execFileAsync('git', ['diff', '--name-only', `${base}..HEAD`], { cwd: wt, encoding: 'utf8', windowsHide: true });
    return stdout.split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
  } catch { return []; }
}

/** Run isolated worktree setup, A2A dispatch + emergency handoff sync, immutable verify, and mergeDryRun (`T020`/`T021`). */
export async function executeBoardCard({
  id, boardDir = 'projects/board', repoRoot = process.cwd(), bus,
  monitor = createContextMonitor(), cargoTargetDir, runCommand = defaultRunCommand, agentOverride, confirm,
} = {}) {
  let card = await loadCard(id, boardDir), env = process.env;
  if (!card.worktree?.path || !isOwnWorktree(repoRoot, card.worktree.path) || !fs.existsSync(card.worktree.path)) {
    const wt = await setupWorktree({ cardId: card.id, title: card.title, repoRoot, cargoTargetDir });
    card.worktree = { branch: wt.branch, path: wt.worktreePath, baseCommit: wt.baseCommit, lastCommit: wt.baseCommit };
    env = wt.env;
    writeCardAtomic(card, boardDir);
  }
  if (card.status === 'ready') card = await transitionCard(id, 'in_progress', { agentId: agentOverride }, boardDir);
  else if (agentOverride) { card.activeAgent = agentOverride; writeCardAtomic(card, boardDir); }
  if (bus) {
    const onHandoff = async ({ fromAgent, toAgent, reason }) => {
      const cur = await loadCard(id, boardDir);
      const packet = buildEmergencyHandoff({ worktreePath: cur.worktree.path, card: cur, reason, contextPct: monitor.evaluate(fromAgent).effectivePct });
      syncHandoffFiles({ worktreePath: cur.worktree.path, card: cur, packet });
      await transitionCard(id, 'handoff', { handoff: packet }, boardDir);
      await transitionCard(id, 'in_progress', { agentId: toAgent }, boardDir);
    };
    const res = await bus.dispatchTask({ card, worktreePath: card.worktree.path, agentId: card.activeAgent, onHandoff });
    card = await loadCard(id, boardDir);
    if (res.state === 'failed') {
      const packet = buildEmergencyHandoff({ worktreePath: card.worktree.path, card, reason: 'crash', terminalTail: String(res.error ?? '') });
      syncHandoffFiles({ worktreePath: card.worktree.path, card, packet });
      return transitionCard(id, 'handoff', { handoff: packet }, boardDir);
    }
  }
  for (const cmd of card.verify.commands) {
    const r = await runCommand(cmd, { cwd: card.worktree.path, env, confirm });
    if (!r.ok) return transitionCard(id, 'verify', { passed: false, errorLog: r.output.slice(-2000) }, boardDir);
  }
  await transitionCard(id, 'verify', { passed: true }, boardDir);
  const dry = await mergeDryRun({ repoRoot, worktreePath: card.worktree.path });
  return transitionCard(id, 'merge_dry_run', { conflict: !dry.clean, changedFiles: dry.clean ? await gitChangedFiles(card.worktree.path, card.worktree.baseCommit) : [] }, boardDir);
}

/** Human-only `review -> done` transition with guaranteed Windows worktree teardown. */
export async function approveBoardCard(id, { actor, boardDir = 'projects/board', repoRoot = process.cwd(), killWorktreePids } = {}) {
  const doneCard = await transitionCard(id, 'done', { actor }, boardDir);
  if (doneCard.worktree?.path) await teardownWorktree({ repoRoot, worktreePath: doneCard.worktree.path, killWorktreePids });
  return doneCard;
}
