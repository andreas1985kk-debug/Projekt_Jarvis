// Live-Gadgets (live-gadgets.mjs) & Plugins-Hub integration tests. Run: npm test
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildPluginsGraph } from '../connectors-catalog.mjs';
import {
  createDemoBayernGoalEvent, createLiveGadgetManager, evaluateBayernMatches, fetchBayernMatches,
  isGadgetEnabled, listLiveGadgets, normalizeEspnEvent, normalizeOpenLigaMatch, setGadgetEnabled,
} from '../live-gadgets.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '../../..');

// 1. Default OFF + toggle state + Plugins & Skills 3D graph integration
const cfg = {};
assert.equal(isGadgetEnabled(cfg, 'fc-bayern-live'), false, 'live gadgets start disabled on install');
setGadgetEnabled(cfg, 'fc-bayern-live', true);
assert.equal(isGadgetEnabled(cfg, 'fc-bayern-live'), true);
const gList = listLiveGadgets(cfg);
assert.equal(gList.length, 1);
assert.equal(gList[0].enabled, true);
const graph = buildPluginsGraph({ liveGadgets: gList });
const gNode = graph.nodes.find((n) => n.id === 'gadget-fc-bayern-live');
assert.ok(gNode && gNode.toggleable && gNode.toggleKind === 'gadget' && gNode.enabled === true && gNode.status === 'green');

// 2. OpenLigaDB normalization (home & away goal attribution)
const now = Date.UTC(2026, 11, 4, 18, 0, 0);
const ol = normalizeOpenLigaMatch({
  matchID: 777,
  matchDateTimeUTC: new Date(now + 3600_000).toISOString(),
  leagueName: '1. Fußball-Bundesliga',
  team1: { teamName: 'FC Bayern München' },
  team2: { teamName: 'Borussia Dortmund' },
  matchIsFinished: false,
  goals: [
    { goalID: 1, matchMinute: 12, scoreTeam1: 1, scoreTeam2: 0, goalGetterName: 'Harry Kane' },
    { goalID: 2, matchMinute: 29, scoreTeam1: 1, scoreTeam2: 1, goalGetterName: 'Julian Brandt' },
  ],
});
assert.equal(ol.bayernIsHome, true);
assert.equal(ol.goals[0].team, 'bayern');
assert.equal(ol.goals[1].team, 'opponent');

// 3. ESPN Champions League normalization
const espn = normalizeEspnEvent({
  id: '9001',
  date: new Date(now + 90 * 60_000).toISOString(),
  competitions: [{
    competitors: [
      { homeAway: 'home', score: '0', team: { id: '200', displayName: 'Real Madrid' } },
      { homeAway: 'away', score: '1', team: { id: '132', displayName: 'Bayern Munich' } },
    ],
    status: { type: { state: 'in' }, displayClock: "41'" },
    details: [{ scoringPlay: true, clock: { displayValue: "41'" }, team: { id: '132' }, athletesInvolved: [{ displayName: 'Jamal Musiala' }] }],
  }],
});
assert.equal(espn.bayernIsHome, false);
assert.equal(espn.status, 'live');
assert.equal(espn.goals[0].team, 'bayern');
assert.equal(espn.goals[0].scorer, 'Jamal Musiala');

// 4. Schedule alerts + live kickoff + Bayern goal + opponent goal + full-time + deduplication
const st = { seen: new Set(), prevStatus: new Map(), prevGoals: new Map(), seeded: false };
const tomorrowMatch = {
  uid: 'm-tmr', competition: 'Bundesliga', home: 'FC Bayern München', away: 'RB Leipzig',
  bayernIsHome: true, kickoffMs: now + 24 * 3600_000, status: 'upcoming', scoreHome: 0, scoreAway: 0, goals: [],
};
const r1 = evaluateBayernMatches([tomorrowMatch], st, now);
assert.equal(r1.events.length, 1);
assert.equal(r1.events[0].kind, 'preview_tomorrow');
assert.equal(evaluateBayernMatches([tomorrowMatch], st, now + 60_000).events.length, 0, 'no duplicate tomorrow notice');

const soonMatch = { ...tomorrowMatch, uid: 'm-soon', kickoffMs: now + 65 * 60_000 };
const r2 = evaluateBayernMatches([soonMatch], st, now);
assert.equal(r2.events[0].kind, 'preview_soon');

const live0 = { ...soonMatch, status: 'live', kickoffMs: now - 60_000 };
const r3 = evaluateBayernMatches([live0], st, now);
assert.equal(r3.events[0].kind, 'kickoff');

const live1 = { ...live0, scoreHome: 1, goals: [{ id: 'g1', minute: 19, scorer: 'Michael Olise', team: 'bayern', scoreText: '1:0' }] };
const r4 = evaluateBayernMatches([live1], st, now + 19 * 60_000);
assert.equal(r4.events[0].kind, 'goal_bayern');
assert.equal(r4.events[0].celebration, true);
assert.equal(r4.events[0].headline, 'TOR!');
assert.match(r4.events[0].speech, /Michael Olise/);

const live2 = { ...live1, scoreAway: 1, goals: [...live1.goals, { id: 'g2', minute: 52, scorer: 'Xavi Simons', team: 'opponent', scoreText: '1:1' }] };
const r5 = evaluateBayernMatches([live2], st, now + 52 * 60_000);
assert.equal(r5.events[0].kind, 'goal_opponent');
assert.equal(r5.events[0].celebration, true);
assert.equal(r5.events[0].headline, 'GEGENTOR');
assert.match(r5.events[0].speech, /Xavi Simons/);

const fin = { ...live2, status: 'finished' };
const r6 = evaluateBayernMatches([fin], st, now + 110 * 60_000);
assert.equal(r6.events[0].kind, 'fulltime');

// 5. Manager stays idle when OFF, clears ticker when turned OFF, and fires demo goal events
let enabled = false, fetches = 0, lastTicker = 'unset';
const events = [];
const mgr = createLiveGadgetManager({
  isEnabled: () => enabled,
  fetchImpl: async () => { fetches += 1; return { ok: true, json: async () => [] }; },
  onTicker: (t) => { lastTicker = t; },
  onEvent: (e) => { events.push(e); },
});
mgr.sync();
assert.equal(fetches, 0, 'no background fetch while disabled');
assert.equal(lastTicker, null);

enabled = true;
await mgr.tick();
assert.ok(fetches > 0, 'fetches free endpoints when enabled');
assert.ok(lastTicker?.ticker, 'populates matrix ticker when enabled');

const demo = createDemoBayernGoalEvent('bayern');
assert.equal(demo.headline, 'TOR!');
mgr.triggerDemo('opponent');
assert.equal(events.at(-1).headline, 'GEGENTOR');

enabled = false;
mgr.sync();
assert.equal(lastTicker, null, 'disabling immediately clears desktop ticker');
mgr.stop();

// 6. UI & Wallpaper markers present
const wallpaper = fs.readFileSync(path.join(root, 'jarvis', 'live-wallpaper.html'), 'utf8');
for (const marker of ['id="matrix-ticker"', 'id="goal-stage"', 'celebEnv', 'liveTicker']) {
  assert.ok(wallpaper.includes(marker), `live-wallpaper.html missing ${marker}`);
}
const panelJs = fs.readFileSync(path.join(root, 'panel', 'panel.js'), 'utf8');
assert.ok(panelJs.includes('state.liveGadgets') && panelJs.includes('gadget:sw:'), 'panel.js renders live-gadget toggle under Skills');
const vizHtml = fs.readFileSync(path.join(root, 'jarvis', 'viz-3d.html'), 'utf8');
assert.ok(vizHtml.includes('gadget_toggle') && vizHtml.includes('gadget_test'), 'viz-3d.html wires gadget toggle & test buttons');

// Verify fetchBayernMatches handles mixed endpoint failure gracefully
const mixed = await fetchBayernMatches({
  now,
  fetchImpl: async (url) => (url.includes('bl1') ? { ok: true, json: async () => [{ matchID: 1, matchDateTimeUTC: new Date(now + 3600_000).toISOString(), team1: { teamName: 'FC Bayern München' }, team2: { teamName: 'VfB Stuttgart' }, goals: [] }] } : { ok: false, status: 503 }),
});
assert.equal(mixed.length, 1);
assert.equal(mixed[0].away, 'VfB Stuttgart');

console.log('live gadgets tests: passed');
