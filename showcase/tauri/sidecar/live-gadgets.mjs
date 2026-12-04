// Modular, token-free Live-Gadget add-ons (default OFF; toggled in Plugins & Skills).
// Primary source: OpenLigaDB (no API key), plus ESPN public Champions League scoreboard fallback.

export const LIVE_GADGET_CATALOG = [
  {
    id: 'fc-bayern-live',
    name: 'FC Bayern Live-Kommentator',
    brand: 'bayern',
    color: '#ef4444',
    category: 'Sport & Live-Ticker',
    team: 'FC Bayern München',
    description: 'Überwacht Spielplan (Vortag & 1–2h vorher) kostenlos ohne Token-Verbrauch und kommentiert Tore/Ereignisse im Desktop-Ticker.',
  },
];

export const isGadgetEnabled = (config, id) => config?.liveGadgets?.[id]?.enabled === true;

export function setGadgetEnabled(config, id, enabled) {
  if (!config.liveGadgets || typeof config.liveGadgets !== 'object') config.liveGadgets = {};
  const prev = config.liveGadgets[id] && typeof config.liveGadgets[id] === 'object' ? config.liveGadgets[id] : {};
  config.liveGadgets[id] = { ...prev, enabled: !!enabled };
  return config.liveGadgets[id];
}

export function listLiveGadgets(config) {
  return LIVE_GADGET_CATALOG.map((g) => ({ ...g, enabled: isGadgetEnabled(config, g.id) }));
}

export const isBayernName = (name) => /fc\s*bayern|bayern\s*m[uü]nchen|\bbayern\b/i.test(String(name ?? ''));

const pad2 = (n) => String(n).padStart(2, '0');
const fmtTime = (ms) => { const d = new Date(ms); return `${pad2(d.getHours())}:${pad2(d.getMinutes())}`; };
const dayKey = (ms) => { const d = new Date(ms); return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`; };
const espnDate = (ms) => dayKey(ms).replace(/-/g, '');
const seasonOf = (ms) => { const d = new Date(ms); return d.getMonth() >= 6 ? d.getFullYear() : d.getFullYear() - 1; };

/** Normalize one OpenLigaDB match object into the unified live-gadget match shape. */
export function normalizeOpenLigaMatch(m) {
  if (!m || typeof m !== 'object') return null;
  const home = String(m.team1?.teamName || m.team1?.shortName || '').trim();
  const away = String(m.team2?.teamName || m.team2?.shortName || '').trim();
  if (!home || !away || (!isBayernName(home) && !isBayernName(away))) return null;
  const kickoffMs = Date.parse(m.matchDateTimeUTC || m.matchDateTime || '');
  if (!Number.isFinite(kickoffMs)) return null;
  const bayernIsHome = isBayernName(home);
  const rawGoals = Array.isArray(m.goals) ? [...m.goals].sort((a, b) => (a.matchMinute ?? 0) - (b.matchMinute ?? 0) || (a.goalID ?? 0) - (b.goalID ?? 0)) : [];
  let p1 = 0, p2 = 0;
  const goals = rawGoals.map((g, i) => {
    const s1 = Number.isFinite(Number(g.scoreTeam1)) ? Number(g.scoreTeam1) : p1;
    const s2 = Number.isFinite(Number(g.scoreTeam2)) ? Number(g.scoreTeam2) : p2;
    const scoredByHome = s1 > p1 || (s2 === p2 && bayernIsHome && !g.isOwnGoal);
    p1 = s1; p2 = s2;
    const team = scoredByHome ? (bayernIsHome ? 'bayern' : 'opponent') : (bayernIsHome ? 'opponent' : 'bayern');
    return {
      id: String(g.goalID ?? `${i}-${g.matchMinute ?? 0}-${s1}-${s2}`),
      minute: Number(g.matchMinute) || 0,
      scorer: String(g.goalGetterName || 'Unbekannt').trim(),
      team,
      scoreText: `${s1}:${s2}`,
      isPenalty: !!g.isPenalty,
      isOwnGoal: !!g.isOwnGoal,
    };
  });
  const results = Array.isArray(m.matchResults) ? m.matchResults : [];
  const finalRes = results.find((r) => r.resultTypeID === 2) ?? results.at(-1);
  const scoreHome = rawGoals.length ? p1 : (Number(finalRes?.pointsTeam1) || 0);
  const scoreAway = rawGoals.length ? p2 : (Number(finalRes?.pointsTeam2) || 0);
  const started = Date.now() >= kickoffMs - 60_000 && (rawGoals.length > 0 || results.length > 0 || Date.now() <= kickoffMs + 135 * 60_000);
  const status = m.matchIsFinished ? 'finished' : (started && Date.now() >= kickoffMs ? 'live' : 'upcoming');
  return {
    uid: `ol-${m.matchID ?? `${dayKey(kickoffMs)}-${home}-${away}`}`,
    competition: String(m.leagueName || m.leagueShortcut || 'Bundesliga').trim(),
    home, away, bayernIsHome, kickoffMs, status, scoreHome, scoreAway, goals, minute: goals.at(-1)?.minute ?? null,
  };
}

/** Normalize one ESPN public scoreboard event (used for UEFA Champions League). */
export function normalizeEspnEvent(ev, competition = 'Champions League') {
  const comp = ev?.competitions?.[0];
  const competitors = Array.isArray(comp?.competitors) ? comp.competitors : [];
  const homeObj = competitors.find((c) => c.homeAway === 'home') ?? competitors[0];
  const awayObj = competitors.find((c) => c.homeAway === 'away') ?? competitors[1];
  const home = String(homeObj?.team?.displayName || homeObj?.team?.name || '').trim();
  const away = String(awayObj?.team?.displayName || awayObj?.team?.name || '').trim();
  if (!home || !away || (!isBayernName(home) && !isBayernName(away))) return null;
  const kickoffMs = Date.parse(ev.date || comp?.date || '');
  if (!Number.isFinite(kickoffMs)) return null;
  const bayernIsHome = isBayernName(home);
  const st = comp?.status?.type?.state;
  const status = st === 'post' ? 'finished' : st === 'in' ? 'live' : 'upcoming';
  const scoreHome = Number(homeObj?.score) || 0;
  const scoreAway = Number(awayObj?.score) || 0;
  const details = Array.isArray(comp?.details) ? comp.details.filter((d) => d?.scoringPlay) : [];
  let bScore = 0, oScore = 0;
  const goals = details.map((d, i) => {
    const scoredBayern = String(d?.team?.id ?? '') === String(bayernIsHome ? homeObj?.team?.id : awayObj?.team?.id);
    if (scoredBayern) bScore += 1; else oScore += 1;
    const min = parseInt(String(d?.clock?.displayValue ?? '0'), 10) || 0;
    const scorer = String(d?.athletesInvolved?.[0]?.displayName || 'Torschütze').trim();
    const sH = bayernIsHome ? bScore : oScore, sA = bayernIsHome ? oScore : bScore;
    return {
      id: `espn-${ev.id}-${i}-${min}`, minute: min, scorer,
      team: scoredBayern ? 'bayern' : 'opponent', scoreText: `${sH}:${sA}`, isPenalty: !!d?.penaltyKick, isOwnGoal: !!d?.ownGoal,
    };
  });
  return {
    uid: `espn-${ev.id}`, competition, home, away, bayernIsHome, kickoffMs, status, scoreHome, scoreAway, goals,
    minute: parseInt(String(comp?.status?.displayClock ?? ''), 10) || goals.at(-1)?.minute || null,
  };
}

/** Fetch free FC Bayern fixtures & live scores (OpenLigaDB BL1 + DFB, ESPN UCL). */
export async function fetchBayernMatches({ fetchImpl = fetch, now = Date.now() } = {}) {
  const season = seasonOf(now);
  const getJson = async (url) => {
    const res = await fetchImpl(url, { signal: AbortSignal.timeout(8000), headers: { Accept: 'application/json' } });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return res.json();
  };
  const urls = [
    { kind: 'ol', url: `https://api.openligadb.de/getmatchdata/bl1/${season}/Bayern` },
    { kind: 'ol', url: `https://api.openligadb.de/getmatchdata/dfb/${season}/Bayern` },
    { kind: 'espn', url: `https://site.api.espn.com/apis/site/v2/sports/soccer/uefa.champions/scoreboard?dates=${espnDate(now)}` },
    { kind: 'espn', url: `https://site.api.espn.com/apis/site/v2/sports/soccer/uefa.champions/scoreboard?dates=${espnDate(now + 86_400_000)}` },
  ];
  const settled = await Promise.allSettled(urls.map((u) => getJson(u.url).then((data) => ({ kind: u.kind, data }))));
  const byKey = new Map();
  for (const r of settled) {
    if (r.status !== 'fulfilled') continue;
    const list = r.value.kind === 'ol'
      ? (Array.isArray(r.value.data) ? r.value.data : []).map(normalizeOpenLigaMatch)
      : (Array.isArray(r.value.data?.events) ? r.value.data.events : []).map((e) => normalizeEspnEvent(e));
    for (const m of list) {
      if (!m) continue;
      const opp = m.bayernIsHome ? m.away : m.home;
      const k = `${dayKey(m.kickoffMs)}|${opp.toLowerCase().slice(0, 8)}`;
      if (!byKey.has(k) || m.goals.length >= (byKey.get(k).goals?.length ?? 0)) byKey.set(k, m);
    }
  }
  return [...byKey.values()].sort((a, b) => a.kickoffMs - b.kickoffMs);
}

/** Build a demo TOR! / GEGENTOR event so the desktop ticker and center animation can be previewed anytime. */
export function createDemoBayernGoalEvent(team = 'bayern', now = Date.now()) {
  const isBayern = team !== 'opponent';
  return {
    eventId: `demo-${now}`,
    kind: isBayern ? 'goal_bayern' : 'goal_opponent',
    team: isBayern ? 'bayern' : 'opponent',
    celebration: true,
    celebrationAt: now,
    badge: isBayern ? 'TOR! FC BAYERN' : 'GEGENTOR · BVB',
    headline: isBayern ? 'TOR!' : 'GEGENTOR',
    subline: isBayern ? "Harry Kane (67') · FC Bayern 2:1 Dortmund" : "Serhou Guirassy (67') · FC Bayern 1:1 Dortmund",
    ticker: isBayern
      ? "[TOR! 67'] TOOOOR für den FC Bayern! Harry Kane trifft zum 2:1 gegen Dortmund!"
      : "[TOR 67'] Gegentor durch Serhou Guirassy (Dortmund) — Stand: 1:1",
    speech: isBayern
      ? 'Tooooor für den FC Bayern! Harry Kane trifft in der 67. Minute! Neuer Spielstand: 2 zu 1 gegen Dortmund!'
      : 'Tor für Dortmund in der 67. Minute durch Serhou Guirassy. Es steht 1 zu 1.',
  };
}

/** Deterministic commentator & schedule-alert diff across polls (zero tokens). */
export function evaluateBayernMatches(matches = [], state = { seen: new Set(), prevStatus: new Map(), prevGoals: new Map(), seeded: false }, now = Date.now()) {
  const events = [];
  const nextMatch = matches.find((m) => m.status === 'live') ?? matches.find((m) => m.status === 'upcoming' && m.kickoffMs >= now - 15 * 60_000) ?? null;
  const nearKickoff = matches.some((m) => m.status === 'live' || (m.status === 'upcoming' && m.kickoffMs - now <= 10 * 60_000 && m.kickoffMs >= now - 130 * 60_000));

  for (const m of matches) {
    const opp = m.bayernIsHome ? m.away : m.home;
    const score = `${m.scoreHome}:${m.scoreAway}`;
    const prevSt = state.prevStatus.get(m.uid);
    const prevGoalIds = state.prevGoals.get(m.uid) ?? new Set();

    if (m.status === 'upcoming') {
      const diff = m.kickoffMs - now;
      const t = fmtTime(m.kickoffMs);
      if (diff > 0 && diff <= 2 * 3600_000 && !state.seen.has(`soon:${m.uid}`)) {
        state.seen.add(`soon:${m.uid}`);
        const mins = Math.max(1, Math.round(diff / 60_000));
        const when = mins >= 60 ? `etwa ${Math.round(mins / 60)} Stunde${mins >= 90 ? 'n' : ''}` : `${mins} Minuten`;
        events.push({
          eventId: `soon-${m.uid}-${now}`, kind: 'preview_soon', celebration: false,
          badge: 'BALD ANPFIFF', headline: 'ANPFIFF IN KÜRZE',
          ticker: `[ANSTOSS IN ${mins} MIN] FC Bayern vs. ${opp} (${t} Uhr · ${m.competition})`,
          speech: `Hinweis zum Spiel: In ${when} spielt der FC Bayern gegen ${opp}. Anstoß ist um ${t} Uhr.`,
        });
      } else if (diff > 2 * 3600_000 && dayKey(m.kickoffMs) === dayKey(now + 86_400_000) && !state.seen.has(`day:${m.uid}`)) {
        state.seen.add(`day:${m.uid}`);
        events.push({
          eventId: `day-${m.uid}-${now}`, kind: 'preview_tomorrow', celebration: false,
          badge: 'MORGEN · SPIELTAG', headline: 'BAYERN MORGEN',
          ticker: `[SPIELPLAN] Morgen ${t} Uhr: FC Bayern vs. ${opp} (${m.competition})`,
          speech: `Kurzer Ausblick: Morgen um ${t} Uhr spielt der FC Bayern gegen ${opp}.`,
        });
      }
    }

    if (m.status === 'live') {
      if (prevSt === 'upcoming' && !state.seen.has(`kick:${m.uid}`)) {
        state.seen.add(`kick:${m.uid}`);
        events.push({
          eventId: `kick-${m.uid}-${now}`, kind: 'kickoff', celebration: false,
          badge: 'LIVE · ANPFIFF', headline: 'ANPFIFF!',
          ticker: `[LIVE] Anpfiff! ${m.home} gegen ${m.away} (${m.competition}) läuft jetzt!`,
          speech: `Anpfiff! ${m.home} gegen ${m.away} hat gerade begonnen.`,
        });
      }
      if (!state.seeded && prevSt === undefined) {
        for (const g of m.goals) prevGoalIds.add(g.id);
      } else {
        for (const g of m.goals) {
          if (prevGoalIds.has(g.id)) continue;
          prevGoalIds.add(g.id);
          const isBayern = g.team === 'bayern';
          events.push({
            eventId: `goal-${m.uid}-${g.id}`, kind: isBayern ? 'goal_bayern' : 'goal_opponent',
            team: g.team, celebration: true, celebrationAt: now,
            badge: isBayern ? 'TOR! FC BAYERN' : `GEGENTOR · ${opp.toUpperCase()}`,
            headline: isBayern ? 'TOR!' : 'GEGENTOR',
            subline: `${g.scorer} (${g.minute}') · ${m.home} ${g.scoreText} ${m.away}`,
            ticker: isBayern
              ? `[TOR! ${g.minute}'] TOOOOR für den FC Bayern! ${g.scorer} trifft zum ${g.scoreText} gegen ${opp}!`
              : `[TOR ${g.minute}'] Gegentor durch ${g.scorer} (${opp}) — Stand: ${g.scoreText}`,
            speech: isBayern
              ? `Tooooor für den FC Bayern! ${g.scorer} trifft in der ${g.minute}. Minute! Neuer Spielstand: ${g.scoreText.replace(':', ' zu ')} gegen ${opp}.`
              : `Tor für ${opp} in der ${g.minute}. Minute durch ${g.scorer}. Es steht ${g.scoreText.replace(':', ' zu ')}.`,
          });
        }
      }
    }

    if (m.status === 'finished' && prevSt === 'live' && !state.seen.has(`end:${m.uid}`)) {
      state.seen.add(`end:${m.uid}`);
      events.push({
        eventId: `end-${m.uid}-${now}`, kind: 'fulltime', celebration: false,
        badge: 'ABPFIFF', headline: `ABPFIFF · ${score}`,
        ticker: `[ENDE] Abpfiff: ${m.home} ${score} ${m.away}`,
        speech: `Abpfiff! Endstand ${m.home} gegen ${m.away}: ${m.scoreHome} zu ${m.scoreAway}.`,
      });
    }
    state.prevStatus.set(m.uid, m.status);
    state.prevGoals.set(m.uid, prevGoalIds);
  }
  state.seeded = true;

  const statusText = nextMatch
    ? (nextMatch.status === 'live'
      ? `LIVE${nextMatch.minute ? ` ${nextMatch.minute}'` : ''} · ${nextMatch.home} ${nextMatch.scoreHome}:${nextMatch.scoreAway} ${nextMatch.away}`
      : `NÄCHSTES SPIEL · ${dayKey(nextMatch.kickoffMs) === dayKey(now) ? 'Heute' : dayKey(nextMatch.kickoffMs) === dayKey(now + 86_400_000) ? 'Morgen' : new Date(nextMatch.kickoffMs).toLocaleDateString('de-DE', { weekday: 'short', day: '2-digit', month: '2-digit' })} ${fmtTime(nextMatch.kickoffMs)} · FC Bayern vs. ${nextMatch.bayernIsHome ? nextMatch.away : nextMatch.home}`)
    : 'FC BAYERN LIVE-RADAR · AKTIV (KEIN SPIEL IN KÜRZE)';

  return { events, statusText, pollMs: nearKickoff ? 45_000 : 15 * 60_000 };
}

/** Background polling manager: starts/stops immediately with the Plugins & Skills toggle. */
export function createLiveGadgetManager({ isEnabled, onEvent, onTicker, fetchImpl = fetch } = {}) {
  const state = { seen: new Set(), prevStatus: new Map(), prevGoals: new Map(), seeded: false };
  let timer = null, currentTicker = null, running = false;

  const schedule = (ms) => {
    clearTimeout(timer);
    if (!isEnabled?.()) return;
    timer = setTimeout(() => { tick().catch(() => {}); }, ms);
    timer.unref?.();
  };

  async function tick() {
    if (!isEnabled?.()) { currentTicker = null; onTicker?.(null); return; }
    if (running) return;
    running = true;
    let pollMs = 15 * 60_000;
    try {
      const matches = await fetchBayernMatches({ fetchImpl });
      const res = evaluateBayernMatches(matches, state);
      pollMs = res.pollMs;
      if (res.events.length) {
        const last = res.events.at(-1);
        currentTicker = { gadgetId: 'fc-bayern-live', ...last, statusLine: res.statusText };
        onTicker?.(currentTicker);
        for (const ev of res.events) onEvent?.(ev);
      } else {
        currentTicker = { gadgetId: 'fc-bayern-live', eventId: currentTicker?.eventId || 'status', ticker: res.statusText, statusLine: res.statusText, celebration: false };
        onTicker?.(currentTicker);
      }
    } catch {
      currentTicker = currentTicker ?? { gadgetId: 'fc-bayern-live', eventId: 'standby', ticker: 'FC BAYERN LIVE-RADAR · BEREIT', statusLine: 'BEREIT', celebration: false };
      onTicker?.(currentTicker);
    } finally {
      running = false;
      schedule(pollMs);
    }
  }

  function sync() {
    if (!isEnabled?.()) {
      clearTimeout(timer); timer = null; currentTicker = null;
      onTicker?.(null);
      return;
    }
    if (!timer) {
      currentTicker = { gadgetId: 'fc-bayern-live', eventId: 'init', ticker: 'FC BAYERN LIVE-RADAR · PRÜFE SPIELPLAN…', statusLine: 'PRÜFE SPIELPLAN…', celebration: false };
      onTicker?.(currentTicker);
      tick().catch(() => {});
    }
  }

  function triggerDemo(team = 'bayern') {
    const ev = createDemoBayernGoalEvent(team);
    currentTicker = { gadgetId: 'fc-bayern-live', ...ev, statusLine: `DEMO · ${ev.subline}` };
    onTicker?.(currentTicker);
    onEvent?.(ev);
    return ev;
  }

  return { sync, tick, triggerDemo, getTicker: () => currentTicker, stop: () => { clearTimeout(timer); timer = null; } };
}
