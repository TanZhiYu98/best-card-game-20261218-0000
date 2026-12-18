// Session controller: screens, Duel / Lantern Run / Riddles progress, staging and undo, resolution timing and local records.
import { createMatch, commit, settle, youHand, layoutOf, rivalPlaced, scoreOpts, rivalDisplayHand } from './match.js';
import { adviseMoves, draftToPlan, placeInDraft, removeFromDraft, planToDraft, placedFrom } from './plans.js';
import { RIVALS, rivalById } from './rivals.js';
import { nextSeed } from './shuffle.js';
import { resolveTide } from './bids.js';
import { PUZZLES, succeeds, boardFor } from './riddles.js';
import { RESOLVE_TIME, dealDuration } from './motion.js';
import { SUIT_NAMES } from './koi.js';

const STORE_KEY = 'koiwake-v1';
export const RUN_ROUTE = [['sumi', 'pip'], ['moss', 'rill'], ['halo', 'nacre']];

/** Create the application state. `env` supplies the clock, announcer and sound so tests can run headless. */
export function createApp(env) {
  const saved = loadRecords(env.storage);
  return {
    env, screen: 'title', overlay: null, mode: 'duel', now: 0, reduced: !!env.reduced, auto: false,
    seed: env.seed >>> 0, match: null, cfg: null, draft: [], undo: [], sel: null, suggestion: null, anim: {}, result: null,
    rivalIdx: 0, run: null, riddle: { index: 0 }, stars: new Set(saved.stars), best: saved.best, prefs: { muted: !!saved.muted },
    focus: null, hover: null, drag: null, regions: [], adviceKey: '', advice: null, confirmTitle: false, busyUntil: 0, shotError: null,
  };
}

function loadRecords(storage) {
  try { const r = JSON.parse(storage?.getItem(STORE_KEY) ?? 'null'); if (r && r.v === 1) return { stars: r.stars ?? [], best: r.best ?? {}, muted: r.muted }; } catch { /* unreadable: start fresh in memory */ }
  return { stars: [], best: {}, muted: false };
}

function saveRecords(app) {
  if (app.auto) return;
  try { app.env.storage?.setItem(STORE_KEY, JSON.stringify({ v: 1, stars: [...app.stars], best: app.best, muted: app.prefs.muted })); } catch { /* storage off: continue in memory */ }
}

const say = (app, msg) => app.env.announce?.(msg);
export const isBusy = (app) => app.now < app.busyUntil || !!app.anim.resolve || !app.match || app.match.phase !== 'planning';

/** Begin a duel on the table: First Pond, or a fresh deal against one rival. */
export function startDuel(app, { firstPond, rivalId, seed, stop = 0, mode = 'duel' }) {
  app.mode = mode; app.cfg = { seed, stop, rivalId, firstPond: !!firstPond };
  if (mode === 'duel') app.seed = seed;
  beginMatch(app, createMatch(app.cfg));
  say(app, `${rivalById(rivalId).name}. Tide 1 of 7. Your hand: ${youHand(app.match).map((c) => `${SUIT_NAMES[c.suit]} ${c.rank}`).join(', ')}.`);
}

function beginMatch(app, match) {
  app.match = match; app.draft = []; app.undo = []; app.sel = null; app.suggestion = null; app.result = null; app.overlay = null;
  app.screen = 'table'; app.anim = { dealt: { t0: app.now, slots: [0, 1, 2, 3, 4], rival: true } };
  app.busyUntil = app.now + (app.reduced ? 0 : dealDuration(5) + 220); app.adviceKey = '';
}

export const startFirstPond = (app) => startDuel(app, { firstPond: true, rivalId: 'sumi', seed: app.seed });
export const startFresh = (app, rivalId) => startDuel(app, { firstPond: false, rivalId, seed: app.seed });
export const newDeal = (app) => { app.seed = nextSeed(app.seed); startDuel(app, { firstPond: false, rivalId: app.cfg?.rivalId ?? 'sumi', seed: app.seed }); };
export const rematch = (app) => {
  if (app.mode === 'riddle') return startRiddle(app, app.riddle.index);
  if (app.mode === 'run') return startRunStop(app, app.cfg.rivalId);
  startDuel(app, app.cfg);
};

/** Lantern Run: three fresh duels; each stop's deal comes from seed and stop alone. */
export function startRun(app) {
  app.run = { seed: app.seed, stop: 0, picks: [], wins: 0, margin: 0, done: false, crowned: false }; app.mode = 'run'; app.screen = 'run'; app.overlay = null;
  say(app, 'Lantern Run. Choose your first rival.');
}
export function startRunStop(app, rivalId) {
  const run = app.run; run.picks[run.stop] = rivalId; app.mode = 'run';
  app.cfg = { seed: run.seed, stop: run.stop, rivalId, firstPond: false };
  beginMatch(app, createMatch(app.cfg));
  say(app, `Stop ${run.stop + 1} of 3 against ${rivalById(rivalId).name}. Tide 1 of 7. Your hand: ${youHand(app.match).map((c) => `${SUIT_NAMES[c.suit]} ${c.rank}`).join(', ')}.`);
}
export const retryRun = (app) => { const seed = app.run.seed; startRun(app); app.run.seed = seed; };

/** Riddles: open puzzle `index` (0-11). Opening a board earns no star. */
export function startRiddle(app, index) {
  app.mode = 'riddle'; app.riddle = { index }; app.cfg = { seed: PUZZLES[index].seed, rivalId: PUZZLES[index].rival };
  beginMatch(app, boardFor(PUZZLES[index]));
  say(app, `Riddle ${index + 1}: ${PUZZLES[index].name}. Goal: ${PUZZLES[index].goal}.`);
}

/** Recompute the best stack and split for the current hand; cached until the tide changes. Hidden in riddles. */
export function adviceFor(app) {
  const m = app.match;
  if (!m || m.phase !== 'planning' || app.mode === 'riddle') return null;
  const key = `${m.tide}/${m.phase}/${m.seed}/${app.mode}`;
  if (app.adviceKey !== key) { app.adviceKey = key; app.advice = adviseMoves(youHand(m), rivalPlaced(m), layoutOf(m), scoreOpts(m)); }
  return app.advice;
}

/** Live preview of the staged draft against the frozen rival bid; null with an empty draft. */
export function previewOf(app) {
  if (!app.match || !app.draft.length || app.match.phase !== 'planning') return null;
  const hand = youHand(app.match);
  const placed = [...app.draft].sort((a, b) => a.slot - b.slot).map((d) => ({ card: hand[d.slot], lane: d.lane, slot: d.slot }));
  return { placed, result: resolveTide(placed, rivalPlaced(app.match), layoutOf(app.match), scoreOpts(app.match)) };
}

function setDraft(app, draft, suggestion = null) { app.undo.push({ draft: app.draft, suggestion: app.suggestion }); app.draft = draft; app.suggestion = suggestion; }

export function selectSlot(app, slot) {
  if (isBusy(app)) return false;
  const hand = youHand(app.match);
  if (!hand[slot]) return false;
  if (app.draft.some((d) => d.slot === slot)) { setDraft(app, removeFromDraft(app.draft, slot)); say(app, 'Card returned to hand.'); return true; }
  app.sel = app.sel === slot ? null : slot; app.env.sound?.tap();
  say(app, app.sel === null ? 'Selection cleared.' : `Selected card ${slot + 1}. Choose a lantern: A, S or D.`);
  return true;
}

export function placeOnLane(app, lane, slot = app.sel) {
  if (isBusy(app) || slot === null) return false;
  const next = placeInDraft(app.draft, youHand(app.match), slot, lane);
  if (!next) { say(app, 'That placement is not allowed.'); return false; }
  setDraft(app, next); app.sel = null; app.env.sound?.tap();
  const pv = previewOf(app);
  if (pv?.result.you.wakes) app.env.sound?.wake();
  say(app, `Staged. Your bids ${pv.result.you.bids.join(', ')}. ${app.draft.length === 2 ? 'Ready to lock in.' : 'Play 1 more.'}`);
  return true;
}

export function stagePlan(app, plan, which) {
  if (isBusy(app)) return;
  setDraft(app, planToDraft(plan), which); app.sel = null; app.env.sound?.tap();
  const pv = previewOf(app); say(app, `${which} staged. You ${pv.result.points[0]}, rival ${pv.result.points[1]}.`);
}

export function undo(app) {
  if (isBusy(app) || !app.undo.length) return false;
  const prev = app.undo.pop(); app.draft = prev.draft; app.suggestion = prev.suggestion; app.sel = null; say(app, 'Undone.');
  return true;
}

/** Cancel targeting first; otherwise back out of help, or open and close the pause panel. */
export function escape(app) {
  if (app.sel !== null) { app.sel = null; return; }
  if (app.confirmTitle) { app.confirmTitle = false; return; }
  if (app.overlay === 'help') { app.overlay = null; return; }
  if (app.overlay === 'pause') { app.overlay = null; return; }
  if (app.screen === 'table' || app.screen === 'result') { app.overlay = 'pause'; return; }
  if (app.screen !== 'title') app.screen = 'title';
}

/** Lock in: the only irreversible planning action. Needs two staged cards and an idle table. */
export function lockIn(app) {
  if (isBusy(app) || app.draft.length !== 2) return false;
  const plan = draftToPlan(app.draft); const m = app.match;
  if (app.mode === 'riddle') app.riddleOk = succeeds(app.riddle.index, m, plan);
  const rec = commit(m, plan);
  app.anim = { resolve: { t0: app.now, rec } }; app.draft = []; app.undo = []; app.sel = null; app.suggestion = null;
  app.env.sound?.bell();
  const r = rec.result;
  say(app, `Locked. You ${r.points[0]}, ${rivalById(m.rivalId).name} ${r.points[1]}. Totals ${m.scores.join(' to ')}.`);
  return true;
}

/** A click or key while the lock-in animation plays finishes it without selecting anything. */
export function skipResolution(app) {
  if (!app.anim.resolve) return false;
  app.anim.resolve.t0 = app.now - RESOLVE_TIME; finishResolution(app); return true;
}

export function finishResolution(app) {
  const m = app.match; app.anim.resolve = null;
  settle(m);
  if (m.phase === 'over') return matchOver(app);
  app.anim = { dealt: { t0: app.now, slots: [...m.refilled[0]], rival: true } };
  app.busyUntil = app.now + (app.reduced ? 0 : dealDuration(m.refilled[0].length) + 160); app.adviceKey = '';
  app.env.sound?.deal(m.refilled[0].length);
  say(app, `Tide ${m.tide + 1} of ${m.tides}. Rival has committed. Score ${m.scores[0]} to ${m.scores[1]}.`);
}

/** Advance animation clocks. Called every frame with a time in ms. */
export function tick(app, now) {
  app.now = now;
  const r = app.anim.resolve;
  if (r && now - r.t0 >= (app.reduced ? 900 : RESOLVE_TIME)) finishResolution(app);
}

/** The true deciding fact of a finished match, drawn from history: a tie-break, or the biggest lantern that swung it. */
export function decidingFact(app) {
  const m = app.match; const v = m.verdict; const you = v.winner === 0;
  if (v.by === '4s' || v.by === '3s') return `Tied ${m.scores[0]}–${m.scores[1]}: ${you ? 'you' : 'they'} won more ${v.by.slice(0, 1)}-point lanterns (${v.counts[0]} to ${v.counts[1]}).`;
  if (v.by === 'rival tie') return `Tied ${m.scores[0]}–${m.scores[1]} on every tie-break: ties go to ${rivalById(m.rivalId).name}.`;
  const rec = m.last; const layout = rec.layout; const owner = you ? 0 : 1;
  const lanes = rec.result.wins.filter((w) => w.owner === (you ? 0 : 1)).sort((a, b) => b.stake - a.stake);
  if (!lanes.length) {
    const lost = rec.result.wins.sort((a, b) => b.stake - a.stake)[0];
    return lost ? `Last tide: ${lost.stake}-point ${SUIT_NAMES[layout.suits[lost.lane]]} lantern lost ${rec.result.rival.bids[lost.lane]} to ${rec.result.you.bids[lost.lane]}.` : 'Last tide: no lantern was claimed.';
  }
  const w = lanes[0]; const mine = rec.result.you.bids[w.lane]; const theirs = rec.result.rival.bids[w.lane];
  const subject = owner === 0 ? 'You' : rivalById(m.rivalId).name;
  return `Last tide: ${subject} took the ${w.stake}-point ${SUIT_NAMES[layout.suits[w.lane]]} lantern, ${owner === 0 ? `${mine} to ${theirs}` : `${theirs} to ${mine}`}.`;
}

function matchOver(app) {
  const m = app.match; const win = m.verdict.winner === 0; const rival = rivalById(m.rivalId);
  const base = { win, scores: [...m.scores], fact: decidingFact(app), rival: rival.name, t0: app.now };
  if (app.mode === 'riddle') {
    const p = PUZZLES[app.riddle.index]; const ok = app.riddleOk; const r = m.last.result;
    if (ok) { app.stars.add(app.riddle.index); saveRecords(app); }
    app.result = { ...base, win: ok, kind: 'riddle', fact: `Goal: ${p.goal}. ${ok ? 'Met' : 'Missed'}: you ${r.points[0]}, ${rival.name} ${r.points[1]}.` };
  } else if (app.mode === 'run') {
    const run = app.run; run.margin += m.scores[0] - m.scores[1];
    if (win) run.wins += 1;
    run.done = !win || run.stop === 2; run.crowned = win && run.stop === 2;
    app.result = { ...base, kind: 'run', run: { ...run } };
    if (win && run.stop < 2) run.stop += 1;
  } else {
    if (win && !app.cfg.firstPond && !app.auto) { const margin = m.scores[0] - m.scores[1]; if (!(app.best[rival.id] >= margin)) { app.best[rival.id] = margin; saveRecords(app); } }
    app.result = { ...base, kind: 'duel' };
  }
  app.screen = 'result';
  app.env.sound?.[app.result.win ? 'win' : 'lose']();
  say(app, `${app.result.win ? 'YOU WIN' : 'YOU LOSE'}. ${app.result.fact}`);
}

/** Next unsolved riddle after the current one, or -1 when every board has a star. */
export function nextUnsolved(app) {
  for (let k = 1; k <= PUZZLES.length; k += 1) { const i = (app.riddle.index + k) % PUZZLES.length; if (!app.stars.has(i)) return i; }
  return -1;
}

export { RIVALS, rivalDisplayHand, placedFrom };
