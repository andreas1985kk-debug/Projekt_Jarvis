// Media Player slot (`T033`) for generated NotebookLM audio & video overviews under `_research/`.
const MEDIA_EXT = /\.(mp3|wav|m4a|ogg|mp4|webm)$/i;
const VIDEO_EXT = /\.(mp4|webm)$/i;

/** Filter & normalize `_research/` media files into a playable Command-Center playlist. */
export function buildMediaPlaylist(entries = []) {
  return (entries ?? [])
    .filter((e) => e?.path && MEDIA_EXT.test(String(e.path)))
    .map((e, i) => ({
      id: e.id || `media-${i}`,
      title: String(e.title || e.name || String(e.path).split(/[/\\]/).pop()),
      src: String(e.src || e.path),
      kind: VIDEO_EXT.test(String(e.path)) ? 'video' : 'audio',
    }));
}

/** Mount interactive `<audio>` / `<video>` overview controls into `#media-panel`. */
export function mountMediaPlayer({ panelEl, entries = [] } = {}) {
  let playlist = buildMediaPlaylist(entries);
  let activeId = playlist[0]?.id ?? null;
  const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  function render() {
    if (!panelEl) return;
    if (!playlist.length) { panelEl.innerHTML = '<span>Keine _research Audio-/Video-Übersichten geladen</span>'; return; }
    const cur = playlist.find((p) => p.id === activeId) ?? playlist[0];
    const opts = playlist.map((p) => `<option value="${esc(p.id)}"${p.id === cur.id ? ' selected' : ''}>${esc(p.title)}</option>`).join('');
    const tag = cur.kind === 'video' ? `<video controls height="44" src="${esc(cur.src)}"></video>` : `<audio controls src="${esc(cur.src)}"></audio>`;
    panelEl.innerHTML = `<select class="btn" id="media-pick">${opts}</select> ${tag}`;
    panelEl.querySelector('#media-pick')?.addEventListener('change', (e) => { activeId = e.target.value; render(); });
  }

  render();
  return {
    setEntries(next) { playlist = buildMediaPlaylist(next); activeId = playlist[0]?.id ?? null; render(); },
    getPlaylist: () => playlist,
  };
}
