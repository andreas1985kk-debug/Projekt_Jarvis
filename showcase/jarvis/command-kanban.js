// Drag-&-Drop Kanban Board UI for Command Center (`T028`): blocked escalation, red test-diff viewer, human review gate.
export const KANBAN_COLUMNS = ['ready', 'in_progress', 'handoff', 'verify', 'merge_dry_run', 'review', 'blocked', 'done'];
const COL_LABELS = { ready: 'Bereit', in_progress: 'In Arbeit', handoff: 'Handoff', verify: 'Verify', merge_dry_run: 'Dry-Run', review: 'Review', blocked: 'Blockiert', done: 'Erledigt' };

/** Group Kanban cards cleanly into ordered status buckets. */
export function groupCardsByStatus(cards = []) {
  const buckets = Object.fromEntries(KANBAN_COLUMNS.map((s) => [s, []]));
  for (const c of cards) if (buckets[c?.status]) buckets[c.status].push(c);
  return buckets;
}

/** Build UI view-model flagging `blocked` escalation and red test-diff alerts (`changedTestFiles`). */
export function buildCardViewModel(card) {
  const changedTests = Array.isArray(card?.verify?.changedTestFiles) ? card.verify.changedTestFiles : [];
  const live = card?.live === true; // a background agent's card: shown, not moved or approved here
  const isBlocked = card?.status === 'blocked' && !live;
  return {
    id: card?.id ?? '',
    title: card?.title ?? '',
    status: card?.status ?? 'ready',
    activeAgent: card?.activeAgent ?? null,
    isBlocked,
    escalationText: isBlocked ? `Blockiert nach ${card?.verify?.attempts ?? 0}/${card?.verify?.maxRetries ?? 3} Verify-Fehlversuchen` : '',
    changedTestFiles: changedTests,
    isTestDiffAlert: changedTests.length > 0,
    canApprove: card?.status === 'review' && !live,
    live,
    note: card?.note ?? '',
    mine: card?.mine === true, // one of Jarvis's own agents: Jarvis can carry on with it
    canStop: card?.mine === true && (card?.status === 'in_progress' || card?.status === 'review'),
  };
}

/** Construct typed Sidecar/RPC payload for Drag-&-Drop handoff, retry hint, or human merge approval. */
export function buildBoardCommand(action, card, extra = {}) {
  if (action === 'approve') return { type: 'board_approve', id: card.id, actor: 'user_click' };
  if (action === 'run') return { type: 'board_run', id: card.id };
  if (action === 'handoff') return { type: 'board_handoff', id: card.id, reason: 'manual_drag', toAgent: extra.toAgent || null };
  if (action === 'hide') return { type: 'board_pass', id: card.id, to: 'done' };
  if (action === 'stop') return { type: 'board_pass', id: card.id, to: 'stop' };
  if (action === 'pass') return { type: 'board_pass', id: card.id, to: String(extra.to || '') };
  if (action === 'resume') return { type: 'board_resume', id: card.id, userHint: String(extra.userHint || 'Erneut prüfen'), manualSwitch: extra.manualSwitch || null };
  throw new Error(`Unknown board UI action: ${action}`);
}

/** Mount interactive Drag-&-Drop Kanban columns onto `#kanban-board`. */
export function mountKanbanBoard({ boardEl, onDispatch, initialCards = [] } = {}) {
  let cards = [...initialCards], tools = [];
  const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  function render(nextCards = cards) {
    cards = [...nextCards];
    if (!boardEl) return;
    const buckets = groupCardsByStatus(cards);
    boardEl.innerHTML = KANBAN_COLUMNS.map((col) => {
      const items = buckets[col].map((c) => {
        const vm = buildCardViewModel(c);
        const testAlert = vm.isTestDiffAlert ? `<div class="test-diff">TEST-DIFF (ROT): ${vm.changedTestFiles.map(esc).join(', ')}</div>` : '';
        const blocked = vm.isBlocked ? `<div class="banner">${esc(vm.escalationText)} <button class="btn" data-act="resume" data-id="${esc(vm.id)}">Freigeben/Hinweis</button></div>` : '';
        const approve = vm.canApprove ? `<button class="btn approve" data-act="approve" data-id="${esc(vm.id)}">Merge freigeben</button>` : '';
        // "Übergeben an…": the installed AI tools (and Jarvis itself for its own agents).
        const opts = [...(vm.mine ? [{ id: 'jarvis', label: 'Jarvis macht weiter' }] : []), ...tools];
        const pass = opts.length && vm.status !== 'done' ? `<select class="pass" data-pass="${esc(vm.id)}" title="An eine andere KI übergeben"><option value="">Übergeben an…</option>${opts.map((t) => `<option value="${esc(t.id)}">${esc(t.label)}</option>`).join('')}</select>` : '';
        return `<article class="kcard ${vm.isBlocked ? 'blocked' : ''}${vm.live ? ' live' : ''}" draggable="true" data-cid="${esc(vm.id)}">`
          + `<button class="kx" data-act="hide" data-id="${esc(vm.id)}" title="Vom Board ausblenden (nichts wird gelöscht)">✕</button>`
          + `<strong>${esc(vm.id)}</strong> · ${esc(vm.title)}<br><small>Agent: ${esc(vm.activeAgent || '-')}</small>`
          + `${vm.note ? `<div class="why">${esc(vm.note)}</div>` : ''}${testAlert}${blocked}${approve}${vm.canStop ? `<button class="btn" data-act="stop" data-id="${esc(vm.id)}">■ Abbrechen</button>` : ''}${pass}</article>`;
      }).join('');
      const clear = col === 'done' && buckets[col].length ? ' <button class="btn mini" data-clear="done" title="Alle erledigten Karten ausblenden">Erledigte leeren</button>' : '';
      return `<div class="col" data-col="${col}"><h3>${COL_LABELS[col]} (${buckets[col].length})${clear}</h3>${items}</div>`;
    }).join('');

    for (const el of boardEl.querySelectorAll('[draggable="true"]')) {
      el.addEventListener('dragstart', (e) => e.dataTransfer?.setData('text/plain', el.getAttribute('data-cid') || ''));
    }
    for (const colEl of boardEl.querySelectorAll('[data-col]')) {
      colEl.addEventListener('dragover', (e) => e.preventDefault());
      colEl.addEventListener('drop', (e) => {
        e.preventDefault();
        const cid = e.dataTransfer?.getData('text/plain');
        const card = cards.find((x) => x.id === cid), col = colEl.getAttribute('data-col');
        if (!card) return;
        // A live card (agent, Claude Code): Erledigt hides it, Handoff opens "Übergeben an…"; others don't apply to it.
        if (card.live && col === 'done') onDispatch?.(buildBoardCommand('pass', card, { to: 'done' }));
        else if (card.live && col === 'handoff') boardEl.querySelector(`[data-pass="${CSS.escape(card.id)}"]`)?.showPicker?.();
        else if (!card.live && col === 'handoff') onDispatch?.(buildBoardCommand('handoff', card));
      });
    }
    for (const btn of boardEl.querySelectorAll('[data-act]')) {
      btn.addEventListener('click', () => {
        const card = cards.find((x) => x.id === btn.getAttribute('data-id'));
        if (card) onDispatch?.(buildBoardCommand(btn.getAttribute('data-act'), card));
      });
    }
    boardEl.querySelector('[data-clear="done"]')?.addEventListener('click', () => onDispatch?.({ type: 'board_clear_done' }));
    for (const sel of boardEl.querySelectorAll('select[data-pass]')) {
      sel.addEventListener('change', () => {
        const card = cards.find((x) => x.id === sel.getAttribute('data-pass'));
        if (card && sel.value) onDispatch?.(buildBoardCommand('pass', card, { to: sel.value }));
      });
    }
  }

  function setTools(list) {
    const next = Array.isArray(list) ? list : [];
    if (JSON.stringify(next) !== JSON.stringify(tools)) { tools = next; render(); }
  }
  return { render, setTools, getCards: () => cards };
}
