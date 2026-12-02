// Radial Graph-World for Command Center (`T027`): pure layout & Bus-event projection + SVG renderer.
const AMPEL = { green: '#22c55e', yellow: '#f59e0b', red: '#ef4444', gray: '#64748b' };

/** Effective Ampel color for a `ConnectorNode` or `AgentCard` (`gray` when disabled). */
export const effectiveNodeHealth = (node) => (node?.enabled === false ? 'gray' : (node?.health || 'green'));

/** Compute radial ring coordinates (`core` agents/board center-inner, `outer` connectors/MCPs). */
export function computeRadialPositions(nodes = [], { cx = 280, cy = 190, innerR = 78, outerR = 148 } = {}) {
  const inner = nodes.filter((n) => n.kind === 'agent' || n.kind === 'board' || !n.kind);
  const outer = nodes.filter((n) => n.kind && n.kind !== 'agent' && n.kind !== 'board');
  const place = (list, radius, phase = -Math.PI / 2) => list.map((node, i) => {
    const a = phase + (2 * Math.PI * i) / Math.max(1, list.length);
    return { ...node, x: Math.round(cx + Math.cos(a) * radius), y: Math.round(cy + Math.sin(a) * radius), color: AMPEL[effectiveNodeHealth(node)] || AMPEL.green };
  });
  return [...place(inner, inner.length <= 1 ? 0 : innerR), ...place(outer, outerR, -Math.PI / 3)];
}

/** Apply live A2A-Bus event to Graph nodes & active edge traffic highlight. */
export function applyBusEventToGraph(state, eventType, payload = {}) {
  const nodes = (state?.nodes ?? []).map((n) => ({ ...n }));
  let activeLink = state?.activeLink ?? null;
  const setHealth = (id, health, msg) => {
    const n = nodes.find((x) => x.id === id);
    if (!n) return;
    n.health = health;
    if (msg !== undefined) n.statusMessage = msg;
  };
  if (eventType === 'task.dispatched') {
    activeLink = { from: 'kanban', to: payload.agentId };
    setHealth(payload.agentId, 'yellow', `Aktiv: ${payload.cardId || ''}`.trim());
  } else if (eventType === 'task.handoff') {
    activeLink = { from: payload.fromAgent, to: payload.toAgent };
    setHealth(payload.fromAgent, 'yellow', `Handoff: ${payload.reason || ''}`);
    setHealth(payload.toAgent, 'green', `Übernommen (${payload.cardId || ''})`);
  } else if (eventType === 'task.finished') {
    activeLink = null;
    if (payload.agentId) setHealth(payload.agentId, payload.status === 'failed' ? 'red' : 'green', payload.status || 'Bereit');
  } else if (eventType === 'connector.updated' && payload.id) {
    const idx = nodes.findIndex((n) => n.id === payload.id);
    if (idx >= 0) nodes[idx] = { ...nodes[idx], ...payload }; else nodes.push(payload);
  }
  return { nodes, activeLink };
}

/** Mount interactive SVG radial Graph World + 1-Click Toggle + Inspector in `command-center.html`. */
export function mountGraphWorld({ stageEl, inspectorEl, onSend, initialNodes = [] } = {}) {
  let state = { nodes: initialNodes, activeLink: null, selectedId: null };
  const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  function renderInspector(node) {
    if (!inspectorEl || !node) return;
    const actions = (node.quickActions ?? []).map((a) => `<button class="btn" data-qa="${esc(a.id)}">${esc(a.label)}</button>`).join(' ');
    inspectorEl.innerHTML = `<strong>${esc(node.label || node.id)}</strong><br>`
      + `<small>Typ: ${esc(node.kind || 'agent')} · Ampel: ${esc(effectiveNodeHealth(node))} · Circuit: ${esc(node.circuitState || 'closed')}</small>`
      + `<p>${esc(node.statusMessage || 'Bereit')}</p>`
      + `<button class="btn" id="btn-node-toggle">${node.enabled === false ? 'Einschalten' : 'Ausschalten'}</button> ${actions}`;
    inspectorEl.querySelector('#btn-node-toggle')?.addEventListener('click', () => toggleNode(node.id));
  }

  function render() {
    if (!stageEl) return;
    const placed = computeRadialPositions(state.nodes);
    const byId = new Map(placed.map((p) => [p.id, p]));
    const edges = placed.map((n) => `<line x1="280" y1="190" x2="${n.x}" y2="${n.y}" stroke="#17363d" stroke-width="1.5"/>`).join('');
    const link = state.activeLink && byId.get(state.activeLink.from) && byId.get(state.activeLink.to);
    const pulse = link ? `<line x1="${byId.get(link.from).x}" y1="${byId.get(link.from).y}" x2="${byId.get(link.to).x}" y2="${byId.get(link.to).y}" stroke="#2dd4bf" stroke-width="3" stroke-dasharray="6 4"/>` : '';
    const circles = placed.map((n) => `<g data-nid="${esc(n.id)}" style="cursor:pointer"><circle cx="${n.x}" cy="${n.y}" r="22" fill="#0b1c20" stroke="${n.color}" stroke-width="3"/><text x="${n.x}" y="${n.y + 34}" fill="#e6f6f8" font-size="11" text-anchor="middle">${esc(n.label || n.id)}</text></g>`).join('');
    stageEl.innerHTML = `<circle cx="280" cy="190" r="24" fill="#0d2a30" stroke="#2dd4bf" stroke-width="2"/><text x="280" y="194" fill="#e6f6f8" font-size="11" text-anchor="middle">A2A</text>${edges}${pulse}${circles}`;
    for (const g of stageEl.querySelectorAll('[data-nid]')) {
      g.addEventListener('click', () => { state.selectedId = g.getAttribute('data-nid'); renderInspector(state.nodes.find((x) => x.id === state.selectedId)); });
    }
    if (state.selectedId) renderInspector(state.nodes.find((x) => x.id === state.selectedId));
  }

  function toggleNode(id) {
    state.nodes = state.nodes.map((n) => (n.id === id ? { ...n, enabled: n.enabled === false } : n));
    onSend?.({ type: 'connector_toggle', id, enabled: state.nodes.find((n) => n.id === id)?.enabled });
    render();
  }

  return {
    updateNodes(nodes) { state = { ...state, nodes }; render(); },
    onBusEvent(eventType, payload) { state = { ...state, ...applyBusEventToGraph(state, eventType, payload) }; render(); },
    toggleNode,
    getState: () => state,
  };
}
