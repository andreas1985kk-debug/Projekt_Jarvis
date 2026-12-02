// Pure Desktop-Icon-Avoidance layout solver for Jarvis Live-Wallpaper (works in browser & Node tests).
((root) => {
  'use strict';

  const overlapArea = (a, b, pad = 16) => {
    const ax1 = a.x - pad, ay1 = a.y - pad, ax2 = a.x + a.w + pad, ay2 = a.y + a.h + pad;
    const bx1 = b.x, by1 = b.y, bx2 = b.x + b.w, by2 = b.y + b.h;
    const ix = Math.max(0, Math.min(ax2, bx2) - Math.max(ax1, bx1));
    const iy = Math.max(0, Math.min(ay2, by2) - Math.max(ay1, by1));
    return ix * iy;
  };

  /** Normalize `[x, y, w, h]` or `{ x, y, w, h }` icon boxes into clean `{ x, y, w, h }` objects. */
  function normalizeRect(r) {
    if (!r) return null;
    if (Array.isArray(r) && r.length >= 4 && r.every(Number.isFinite)) {
      return { x: r[0], y: r[1], w: Math.max(1, r[2]), h: Math.max(1, r[3]) };
    }
    if (typeof r === 'object' && [r.x, r.y, r.w, r.h].every(Number.isFinite)) {
      return { x: r.x, y: r.y, w: Math.max(1, r.w), h: Math.max(1, r.h) };
    }
    return null;
  }

  /**
   * Pick the clearest `(x, y)` slot for the HUD inside `workArea` so Desktop Icons remain uncovered.
   * Scans anchored quadrants + fine grid offsets and prefers zero-overlap positions cleanly.
   */
  function placeHudInFreeZone(icons = [], workArea = { x: 0, y: 0, w: 1920, h: 1032 }, hudSize = { w: 420, h: 270 }, current = null) {
    const area = normalizeRect(workArea) || { x: 0, y: 0, w: 1920, h: 1032 };
    const pad = 28;
    const w = Math.min(hudSize.w || 420, Math.max(220, area.w - pad * 2));
    const h = Math.min(hudSize.h || 270, Math.max(160, area.h - pad * 2));
    const boxes = (icons || []).map(normalizeRect).filter(Boolean);

    const minX = area.x + pad, maxX = Math.max(minX, area.x + area.w - w - pad);
    const minY = area.y + pad, maxY = Math.max(minY, area.y + area.h - h - pad);
    const midX = Math.round((minX + maxX) / 2), midY = Math.round((minY + maxY) / 2);

    // Preferred calm desktop anchors first (bottom-right, top-right, bottom-left, top-left, center), then fine grid.
    const candidates = [
      { id: 'bottom-right', x: maxX, y: maxY },
      { id: 'top-right', x: maxX, y: minY },
      { id: 'bottom-left', x: minX, y: maxY },
      { id: 'center-right', x: maxX, y: midY },
      { id: 'bottom-center', x: midX, y: maxY },
      { id: 'top-center', x: midX, y: minY },
      { id: 'top-left', x: minX, y: minY },
      { id: 'center', x: midX, y: midY },
    ];
    for (let gy = 0; gy <= 3; gy++) {
      for (let gx = 0; gx <= 3; gx++) {
        candidates.push({
          id: `grid-${gx}-${gy}`,
          x: Math.round(minX + ((maxX - minX) * gx) / 3),
          y: Math.round(minY + ((maxY - minY) * gy) / 3),
        });
      }
    }

    let best = null;
    for (let i = 0; i < candidates.length; i++) {
      const c = candidates[i];
      const rect = { x: c.x, y: c.y, w, h };
      let hits = 0, overlap = 0;
      for (const b of boxes) {
        const oa = overlapArea(rect, b, 14);
        if (oa > 0) { hits += 1; overlap += oa; }
      }
      // Slight stability bias toward current position when equally clear so the HUD never jitters.
      const drift = current ? Math.hypot(c.x - current.x, c.y - current.y) : i * 40;
      const score = overlap * 1000 + hits * 50000 + i * 25 + drift * 0.05;
      if (!best || score < best.score) best = { ...c, w, h, hits, overlap: Math.round(overlap), score };
    }
    return best;
  }

  const api = { placeHudInFreeZone, overlapArea, normalizeRect };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.JarvisWallpaperLayout = api;
})(typeof globalThis !== 'undefined' ? globalThis : window);
