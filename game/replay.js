// Replay: drive the same game from a seed and a move policy through the normal actions, for captures, tests and the probe.
import { createApp, startFirstPond, selectSlot, placeOnLane, lockIn, tick, skipResolution } from './modes.js';
import { rankPlans } from './plans.js';
import { youHand, rivalPlaced, layoutOf, scoreOpts } from './match.js';

export const SHOT_SEED = 41;
export const SHOT_SCAN_LAST = 2048;

/** The plan a capture policy chooses: 'max' takes the best immediate margin, 'min' the worst; canonical order breaks ties. */
export function policyPlan(app, kind) {
  const m = app.match;
  const rows = rankPlans(youHand(m), rivalPlaced(m), layoutOf(m), scoreOpts(m));
  if (kind === 'max') return rows[0].plan;
  return rows.reduce((worst, r) => (r.margin < worst.margin || (r.margin === worst.margin && r.order < worst.order) ? r : worst)).plan;
}

/** Play First Pond to its result using only ordinary actions with each presentation finished immediately. */
export function playFirstPond(app, kind) {
  startFirstPond(app);
  const moves = [];
  let guard = 0;
  while (app.screen === 'table' && guard < 40) {
    guard += 1;
    tick(app, app.busyUntil + 10_000 * guard);
    const plan = policyPlan(app, kind);
    plan.slots.forEach((slot, k) => { selectSlot(app, slot); placeOnLane(app, plan.lanes[k]); });
    if (!lockIn(app)) throw new Error('lock refused during replay');
    moves.push([plan.slots[0], plan.lanes[0], plan.slots[1], plan.lanes[1]]);
    skipResolution(app);
  }
  return moves;
}

const outcomeOf = (app) => (app.screen === 'result' ? (app.result.win ? 'win' : 'loss') : 'unfinished');
const noop = () => {};

/** Headless app for replays: fixed clock, no sound, no storage, no reduced-motion dependency. */
export function replayApp(seed) {
  const app = createApp({ seed, announce: noop, sound: null, storage: null, reduced: true });
  app.auto = true;
  return app;
}

/** Find the first seed from `first` whose scripted game ends as wanted. Returns {seed, moves, app}. */
export function findShotSeed(kind, first = SHOT_SEED) {
  const want = kind === 'win' ? 'win' : 'loss';
  const policy = kind === 'win' ? 'max' : 'min';
  for (let seed = first; seed <= SHOT_SCAN_LAST; seed += 1) {
    const app = replayApp(seed);
    const moves = playFirstPond(app, policy);
    if (outcomeOf(app) === want && moves.length === 7) return { seed, moves, app };
  }
  return null;
}
