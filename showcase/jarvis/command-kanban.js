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
  const isBlocked = card?.status === 'blocked';
  return {
    id: card?.id ?? '',
    title: card?.title ?? '',
    status: card?.status ?? 'ready',
    activeAgent: card?.activeAgent ?? null,
    isBlocked,
    escalationText: isBlocked ? `Blockiert nach ${card?.verify?.attempts ?? 0}/${card?.verify?.maxRetries ?? 3} Verify-Fehlversuchen` : '',
    changedTestFiles: changedTests,
    isTestDiffAlert: changedTests.length > 0,
    canApprove: card?.status === 'review',
  };
}

/** Construct typed Sidecar/RPC payload for Drag-&-Drop handoff, retry hint, or human merge approval. */
export function buildBoardCommand(action, card, extra = {}) {
  if (action === 'approve') return { type: 'board_approve', id: card.id, actor: 'user_click' };
  if (action === 'run') return { type: 'board_run', id: card.id };
  if (action === 'handoff') return { type: 'board_handoff', id: card.id, reason: 'manual_drag', toAgent: extra.toAgent || null };
  if (action === 'resume') return { type: 'board_resume', id: card.id, userHint: String(extra.userHint || 'Erneut prüfen'), manualSwitch: extra.manualSwitch || null };
  throw new Error(`Unknown board UI action: ${action}`);
}

/** Mount interactive Drag-&-Drop Kanban columns onto `#kanban-board`. */
export function mountKanbanBoard({ boardEl, onDispatch, initialCards = [] } = {}) {
  let cards = [...initialCards];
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
        return `<article class="kcard ${vm.isBlocked ? 'blocked' : ''}" draggable="true" data-cid="${esc(vm.id)}">`
          + `<strong>${esc(vm.id)}</strong> · ${esc(vm.title)}<br><small>Agent: ${esc(vm.activeAgent || '-')}</small>`
          + `${testAlert}${blocked}${approve}</article>`;
      }).join('');
      return `<div class="col" data-col="${col}"><h3>${COL_LABELS[col]} (${buckets[col].length})</h3>${items}</div>`;
    }).join('');

    for (const el of boardEl.querySelectorAll('[draggable="true"]')) {
      el.addEventListener('dragstart', (e) => e.dataTransfer?.setData('text/plain', el.getAttribute('data-cid') || ''));
    }
    for (const colEl of boardEl.querySelectorAll('[data-col]')) {
      colEl.addEventListener('dragover', (e) => e.preventDefault());
      colEl.addEventListener('drop', (e) => {
        e.preventDefault();
        const cid = e.dataTransfer?.getData('text/plain');
        const card = cards.find((x) => x.id === cid);
        if (card && colEl.getAttribute('data-col') === 'handoff') onDispatch?.(buildBoardCommand('handoff', card));
      });
    }
    for (const btn of boardEl.querySelectorAll('[data-act]')) {
      btn.addEventListener('click', () => {
        const card = cards.find((x) => x.id === btn.getAttribute('data-id'));
        if (card) onDispatch?.(buildBoardCommand(btn.getAttribute('data-act'), card));
      });
    }
  }

  return { render, getCards: () => cards };
}
