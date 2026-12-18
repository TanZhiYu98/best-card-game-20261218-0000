// One match: authoritative state, phases (planning, resolving, over), the rival's locked intent and transactional commits.
import { VERSION, makeStream, shuffle } from './shuffle.js';
import { OWNER_RIVAL, OWNER_YOU, dealSide, faceOf, refill, zoneIds } from './packs.js';
import { RIVAL_LANE_BONUS, resolveTide } from './bids.js';
import { placedFrom, draftToPlan } from './plans.js';
import { choosePlan, rivalById } from './rivals.js';
import { fnv1a } from './shuffle.js';

export const TIDES = 7;
export const QUEUE_LIMIT = 100;

// First Pond: the authored opening hands, Sumi's opening lock and the two fixed layouts (suit indices: Lotus 0, Moon 1, Reed 2, Ember 3).
const OPENING_YOU = [['Lotus', 4, -1], ['Ember', 5, 1], ['Moon', 6, 1], ['Reed', 3, -1], ['Ember', 1, 1]].map(faceOf);
const OPENING_RIVAL = [['Lotus', 5, -1], ['Moon', 6, 1], ['Reed', 4, 1], ['Ember', 2, -1], ['Lotus', 1, 1]].map(faceOf);
const OPENING_PLAN = { slots: [0, 1], lanes: [0, 1] };
const OPENING_LAYOUTS = [
  { stakes: [4, 3, 2], suits: [0, 1, 2] },
  { stakes: [2, 4, 3], suits: [2, 1, 3] },
];

/** Seven layouts dealt in advance from the layout stream: stakes shuffled first, then four suits shuffled and three kept. */
export function dealLayouts(stream, count = TIDES) {
  return Array.from({ length: count }, () => {
    const stakes = shuffle([2, 3, 4], stream);
    const suits = shuffle([0, 1, 2, 3], stream).slice(0, 3);
    return { stakes, suits };
  });
}

/**
 * Start a match. cfg: {seed, stop, rivalId, firstPond, tides, layouts}. `layouts` lets a riddle pin its single tide.
 * Every stream label is derived from seed and stop alone, so the rival choice never changes the cards.
 */
export function createMatch(cfg) {
  const seed = cfg.seed >>> 0;
  const stop = cfg.stop ?? 0;
  const streams = { you: makeStream(seed, stop, 'player'), rival: makeStream(seed, stop, 'rival'), layout: makeStream(seed, stop, 'layout') };
  const layouts = dealLayouts(streams.layout);
  if (cfg.firstPond) OPENING_LAYOUTS.forEach((l, i) => { layouts[i] = l; });
  const m = {
    version: VERSION, seed, stop, rivalId: cfg.rivalId ?? 'sumi', mode: cfg.mode ?? 'duel', firstPond: !!cfg.firstPond,
    tides: cfg.tides ?? TIDES, tide: 0, layouts, phase: 'planning', scores: [0, 0],
    prizes: [{ 2: 0, 3: 0, 4: 0 }, { 2: 0, 3: 0, 4: 0 }], history: [], last: null, verdict: null,
    laneBonus: cfg.firstPond ? 0 : (cfg.laneBonus ?? RIVAL_LANE_BONUS), rivalCommit: null, hooks: cfg.hooks ?? null,
    zones: [
      dealSide(OWNER_YOU, streams.you, shuffle, cfg.firstPond ? OPENING_YOU : null),
      dealSide(OWNER_RIVAL, streams.rival, shuffle, cfg.firstPond ? OPENING_RIVAL : null),
    ],
  };
  lockRival(m);
  return m;
}

export const layoutOf = (m) => m.layouts[m.tide];
export const youHand = (m) => m.zones[OWNER_YOU].hand;
export const scoreOpts = (m) => ({ rivalLaneBonus: m.laneBonus });

/** Rival chooses first, from public information only, and its two cards move into the committed zone. */
function lockRival(m) {
  const z = m.zones[OWNER_RIVAL];
  const layout = layoutOf(m);
  const forced = m.firstPond && m.tide === 0;
  const plan = forced ? OPENING_PLAN : choosePlan(rivalById(m.rivalId).id, z.hand, layout, m.scores[1] >= m.scores[0]).plan;
  const placed = placedFrom(z.hand, plan);
  m.rivalCommit = placed.map(({ card, lane, slot }) => ({ card, lane, slot }));
  plan.slots.forEach((s) => { z.committed.push(z.hand[s]); z.hand[s] = null; });
}

/** The locked rival placement as an evaluator list. */
export const rivalPlaced = (m) => m.rivalCommit.map(({ card, lane }) => ({ card, lane }));

/** Rival hand as drawn: unspent cards in their slots, committed cards back in their original slots. */
export function rivalDisplayHand(m) {
  const hand = [...m.zones[OWNER_RIVAL].hand];
  m.rivalCommit.forEach((c) => { hand[c.slot] = c.card; });
  return hand;
}

/** Validate a plan against the current hand and phase; returns null if legal, otherwise a reason. */
export function planProblem(m, plan) {
  if (m.phase !== 'planning') return 'not planning';
  if (!plan || plan.slots.length !== 2 || plan.slots[0] === plan.slots[1]) return 'need two distinct cards';
  const hand = youHand(m);
  for (let k = 0; k < 2; k += 1) {
    if (!Number.isInteger(plan.slots[k]) || !hand[plan.slots[k]]) return 'empty slot';
    if (!Number.isInteger(plan.lanes[k]) || plan.lanes[k] < 0 || plan.lanes[k] > 2) return 'bad lane';
  }
  return null;
}

/**
 * Lock in a plan. Transactional: scores, prize counts and zones change only if the bounded event queue finishes.
 * Returns the tide record (used by motion) or throws after rolling back when the queue overflows.
 */
export function commit(m, plan) {
  const problem = planProblem(m, plan);
  if (problem) throw new Error(`illegal commit: ${problem}`);
  const snapshot = JSON.stringify({ s: m.scores, p: m.prizes });
  const hand = [...youHand(m)];
  const layout = layoutOf(m);
  const youPlaced = placedFrom(hand, plan);
  const result = resolveTide(youPlaced, rivalPlaced(m), layout, scoreOpts(m));
  const queue = result.wins.map((w) => ({ ...w }));
  const before = { scores: [...m.scores], tide: m.tide };
  let handled = 0;
  while (queue.length) {
    const ev = queue.shift();
    handled += 1;
    if (handled > QUEUE_LIMIT) {
      const saved = JSON.parse(snapshot); m.scores = saved.s; m.prizes = saved.p;
      throw new Error(`event queue overflow at ${JSON.stringify(ev)}`);
    }
    m.scores[ev.owner] += ev.stake;
    m.prizes[ev.owner][ev.stake] += 1;
    if (m.hooks?.onEvent) queue.push(...(m.hooks.onEvent(ev, handled) ?? []));
  }
  const z = m.zones[OWNER_YOU];
  plan.slots.forEach((s) => { z.committed.push(z.hand[s]); z.hand[s] = null; });
  const discarded = [...z.committed, ...m.zones[OWNER_RIVAL].committed];
  z.discard.push(...z.committed); z.committed = [];
  m.zones[OWNER_RIVAL].discard.push(...m.zones[OWNER_RIVAL].committed); m.zones[OWNER_RIVAL].committed = [];
  m.history.push({ tide: m.tide, move: [plan.slots[0], plan.lanes[0], plan.slots[1], plan.lanes[1]] });
  m.last = { tide: m.tide, plan, hand, layout, youPlaced, rivalCommit: m.rivalCommit, result, before, after: [...m.scores], discarded };
  m.phase = 'resolving';
  if (m.tide === m.tides - 1) { m.verdict = decide(m); }
  return m.last;
}

/** Finish a resolved tide after presentation: end the match, or advance, refill and let the rival lock the next intent. */
export function settle(m) {
  if (m.phase !== 'resolving') return;
  if (m.tide === m.tides - 1) { m.phase = 'over'; return; }
  m.tide += 1;
  m.refilled = [refill(m.zones[OWNER_YOU]), refill(m.zones[OWNER_RIVAL])];
  m.rivalCommit = null;
  lockRival(m);
  m.phase = 'planning';
}

/** commit + settle in one call, for replays and probes. */
export function play(m, plan) {
  const rec = commit(m, plan);
  settle(m);
  return rec;
}

/** Winner by total, then more 4-point lanterns, then more 3s, then the rival. Records the deciding comparison. */
export function decide(m) {
  const [a, b] = m.scores;
  if (a !== b) return { winner: a > b ? 0 : 1, by: 'points', margin: a - b };
  for (const stake of [4, 3]) {
    const x = m.prizes[0][stake]; const y = m.prizes[1][stake];
    if (x !== y) return { winner: x > y ? 0 : 1, by: `${stake}s`, counts: [x, y], margin: 0 };
  }
  return { winner: 1, by: 'rival tie', margin: 0 };
}

/** Hash of the canonical state, excluding visual data, for replay comparison. */
export function stateHash(m) {
  const ids = m.zones.map((z) => zoneIds(z).join(',')).join('|');
  return fnv1a(`${m.seed}/${m.stop}/${m.tide}/${m.scores}/${JSON.stringify(m.prizes)}/${ids}`);
}

/** Rebuild a match from its config and recorded moves through the normal commit path. */
export function replayMoves(cfg, moves) {
  const m = createMatch(cfg);
  const hashes = [];
  for (const [s0, l0, s1, l1] of moves) {
    play(m, draftToPlan([{ slot: s0, lane: l0 }, { slot: s1, lane: l1 }]));
    hashes.push(stateHash(m));
  }
  return { match: m, hashes };
}
