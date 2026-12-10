// One long task (many tool steps after one request) can outgrow a small context window (a 64k local model) on its
// own: folding whole requests can't help there. So inside the task: older tool results shrink to a short head, the
// full text stashed in a file the model can read again; if that's still too much (or the model said it overflowed),
// the oldest steps go altogether. The newest KEEP_STEPS steps stay whole, cut only if they alone don't fit.
export const KEEP_STEPS = 2;
const HEAD = 600;
const textOf = (c) => (typeof c === 'string' ? c : Array.isArray(c) ? c.map((p) => p?.text ?? '').join('') : '');
const sizeOf = (m) => (m.role === 'tool' ? m.content.reduce((n, r) => n + textOf(r.content).length, 0) : textOf(m.content).length);
const total = (msgs) => msgs.reduce((n, m) => n + sizeOf(m), 0);
const isCall = (m) => m.role === 'assistant' && Array.isArray(m.content) && m.content.some((p) => p?.type === 'tool_call');
export const STEPS_NOTE = '[Ältere Zwischenschritte dieser Aufgabe wurden gekürzt, um Platz zu sparen. Volle Ergebnisse liegen in den genannten Dateien; lies sie mit read_file, wenn du sie brauchst.]';

/**
 * msgs: the messages; from: index of the message that starts the task (the request, or the agent's brief);
 * budgetChars: what may be sent; stash(id, text) → a file path or null; force: drop at least one step (after an overflow);
 * noteAt: the user message that gets the note (default: from).
 */
export function shrinkSteps(msgs, { from, budgetChars, stash = () => null, force = false, noteAt = from }) {
  if (from < 0 || (!force && total(msgs) <= budgetChars)) return msgs;
  let changed = false;
  const cut = (r, keep) => {
    const t = textOf(r.content);
    if (t.length <= keep + 200) return r;
    changed = true;
    const where = stash(r.toolCallId, t);
    return { ...r, content: `${t.slice(0, keep)}\n[… gekürzt (${t.length} Zeichen)${where ? `; ganzer Text: ${where}` : ''}]` };
  };
  const tools = () => out.map((m, i) => (i > from && m.role === 'tool' ? i : -1)).filter((i) => i >= 0);
  // 1. Older results of this task: a short head each.
  const older = new Set(msgs.map((m, i) => (i > from && m.role === 'tool' ? i : -1)).filter((i) => i >= 0).slice(0, -KEEP_STEPS));
  let out = msgs.map((m, i) => (older.has(i) ? { ...m, content: m.content.map((r) => cut(r, HEAD)) } : m));
  // 2. Still too much, or forced: the oldest steps go (a call and its results together).
  let dropped = 0;
  while ((total(out) > budgetChars || (force && !dropped)) && tools().length > KEEP_STEPS) {
    const a = out.findIndex((m, i) => i > from && isCall(m));
    if (a < 0) break;
    let b = a + 1;
    while (b < out.length && out[b].role === 'tool') b++;
    out = [...out.slice(0, a), ...out.slice(b)];
    dropped++;
  }
  // 3. The newest steps alone are too big: cut them to what's left.
  const over = total(out) - budgetChars;
  if (over > 0) {
    const last = tools(), each = Math.max(HEAD, Math.floor((budgetChars - (total(out) - last.reduce((n, i) => n + sizeOf(out[i]), 0))) / Math.max(1, last.length)));
    out = out.map((m, i) => (last.includes(i) ? { ...m, content: m.content.map((r) => cut(r, each)) } : m));
  }
  const m = out[noteAt];
  if ((dropped || changed) && m?.role === 'user') {
    if (typeof m.content === 'string' && !m.content.includes(STEPS_NOTE)) out[noteAt] = { ...m, content: `${m.content}\n\n${STEPS_NOTE}` };
    else if (Array.isArray(m.content) && !m.content.some((p) => p?.text?.includes(STEPS_NOTE))) out[noteAt] = { ...m, content: [...m.content, { type: 'text', text: STEPS_NOTE }] };
  }
  return out;
}
