// Two-stage HandoffPacker: graceful checkpoints + deterministic zero-token crash/429 git snapshot.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const START_MARK = '<!-- JARVIS_HANDOFF_START -->';
const END_MARK = '<!-- JARVIS_HANDOFF_END -->';

function runGit(worktreePath, args) {
  try { return execFileSync('git', args, { cwd: worktreePath, encoding: 'utf8', windowsHide: true }).trimEnd(); }
  catch { return ''; }
}

function writeAtomic(filePath, content) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  const tmp = `${filePath}.tmp-${process.pid}`;
  fs.writeFileSync(tmp, content, 'utf8');
  fs.renameSync(tmp, filePath);
}

/** Construct a validated `HandoffPacket` shape matching `data-model.md`. */
export function createHandoffPacket({
  mode = 'graceful',
  reason = 'context_80pct',
  contextPct = 0,
  entryPoint = { file: '', symbol: '', line: 1 },
  completedSteps = [],
  nextStep = '',
  rejectedApproaches = [],
  openQuestions = [],
  gitSnapshot = { statusSummary: '', diffStat: '', lastHunks: '', terminalTail: '' },
} = {}) {
  return {
    mode,
    reason,
    contextPct: Math.max(0, Math.min(100, Number(contextPct) || 0)),
    entryPoint: { file: String(entryPoint?.file ?? ''), symbol: String(entryPoint?.symbol ?? ''), line: Math.max(1, Number(entryPoint?.line) || 1) },
    completedSteps: [...completedSteps],
    nextStep: String(nextStep ?? ''),
    rejectedApproaches: [...rejectedApproaches],
    openQuestions: [...openQuestions],
    gitSnapshot: {
      statusSummary: String(gitSnapshot?.statusSummary ?? ''),
      diffStat: String(gitSnapshot?.diffStat ?? ''),
      lastHunks: String(gitSnapshot?.lastHunks ?? ''),
      terminalTail: String(gitSnapshot?.terminalTail ?? ''),
    },
  };
}

function lookupEntryPoint(worktreePath, statusSummary) {
  const firstLine = statusSummary.split(/\r?\n/).find((l) => l.trim());
  const file = firstLine ? firstLine.replace(/^[ MARC?DU!]{1,2}\s+/, '').trim().replace(/\\/g, '/') : '';
  let symbol = '', line = 1;
  const mapFile = path.join(worktreePath, 'REPO_MAP.md');
  if (file && fs.existsSync(mapFile)) {
    const md = fs.readFileSync(mapFile, 'utf8');
    const row = md.split(/\r?\n/).find((l) => l.includes(`\`${file}\``));
    const m = row?.match(/exports:\s*([A-Za-z_$][\w$]*):(\d+)/);
    if (m) { symbol = m[1]; line = Number(m[2]); }
  }
  return { file, symbol, line };
}

/** Build a deterministic emergency `HandoffPacket` using only local Git/REPO_MAP state (0 LLM tokens). */
export function buildEmergencyHandoff({
  worktreePath, card, reason = 'crash', contextPct = 0, completedSteps = [],
  nextStep, rejectedApproaches = [], openQuestions = [], terminalTail = '',
} = {}) {
  const statusSummary = runGit(worktreePath, ['status', '--short']);
  const diffStat = runGit(worktreePath, ['diff', '--stat']);
  const rawDiff = runGit(worktreePath, ['diff', '-U3']);
  const entryPoint = lookupEntryPoint(worktreePath, statusSummary);
  return createHandoffPacket({
    mode: 'emergency_deterministic',
    reason,
    contextPct,
    entryPoint,
    completedSteps,
    nextStep: nextStep ?? card?.handoff?.nextStep ?? (entryPoint.file ? `Inspect ${entryPoint.file}:${entryPoint.line} and continue verify` : 'Inspect worktree state'),
    rejectedApproaches,
    openQuestions,
    gitSnapshot: { statusSummary, diffStat, lastHunks: rawDiff.slice(0, 3500), terminalTail },
  });
}

/** Render human- & agent-readable `ACTIVE_HANDOFF.md` content. */
export function renderActiveHandoffMarkdown(card, packet) {
  const ep = packet.entryPoint?.file ? `${packet.entryPoint.file}${packet.entryPoint.symbol ? ` (${packet.entryPoint.symbol}:${packet.entryPoint.line})` : `:${packet.entryPoint.line}`}` : '-';
  const lines = [
    `# ACTIVE_HANDOFF — ${card?.id ?? 'TASK'} (${card?.title ?? ''})`,
    '',
    `- **Mode**: \`${packet.mode}\` | **Reason**: \`${packet.reason}\` | **Context**: ${packet.contextPct}%`,
    `- **Active Agent**: ${card?.activeAgent ?? '-'} | **Entry Point**: \`${ep}\``,
    `- **Next Step**: ${packet.nextStep || '-'}`,
    '',
    '## Completed Steps',
    ...(packet.completedSteps.length ? packet.completedSteps.map((s) => `- ${s}`) : ['- (none)']),
    '',
    '## Rejected Approaches',
    ...(packet.rejectedApproaches.length ? packet.rejectedApproaches.map((s) => `- ${s}`) : ['- (none)']),
    '',
    '## Git Snapshot',
    '```text',
    packet.gitSnapshot.statusSummary || '(clean)',
    packet.gitSnapshot.diffStat ? `---\n${packet.gitSnapshot.diffStat}` : '',
    packet.gitSnapshot.terminalTail ? `---\n${packet.gitSnapshot.terminalTail}` : '',
    '```',
  ].filter((x) => x !== '');
  return lines.join('\n') + '\n';
}

function upsertBoundedSection(filePath, sectionBody) {
  const existing = fs.existsSync(filePath) ? fs.readFileSync(filePath, 'utf8') : '';
  const block = `${START_MARK}\n${sectionBody.trim()}\n${END_MARK}`;
  const re = new RegExp(`${START_MARK}[\\s\\S]*?${END_MARK}`, 'm');
  const next = re.test(existing)
    ? existing.replace(re, block)
    : (existing.trimEnd() ? `${existing.trimEnd()}\n\n${block}\n` : `${block}\n`);
  writeAtomic(filePath, next);
}

/** Write `ACTIVE_HANDOFF.md` and update bounded handoff section in `CLAUDE.md` and `AGENTS.md`. */
export function syncHandoffFiles({ worktreePath, card, packet }) {
  const md = renderActiveHandoffMarkdown(card, packet);
  writeAtomic(path.join(worktreePath, 'ACTIVE_HANDOFF.md'), md);
  for (const name of ['CLAUDE.md', 'AGENTS.md']) upsertBoundedSection(path.join(worktreePath, name), md);
  return { activeHandoffPath: path.join(worktreePath, 'ACTIVE_HANDOFF.md'), markdown: md };
}
