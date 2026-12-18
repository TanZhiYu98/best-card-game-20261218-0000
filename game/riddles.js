// Riddles: twelve one-tide boards. Objectives use the same evaluator as play; the verified seed records live in puzzles.js.
import { scorePlan, placedFrom, isStack, enumeratePlans } from './plans.js';
import { createMatch, layoutOf, rivalPlaced, scoreOpts, youHand } from './match.js';
import { PUZZLE_RECORDS } from './puzzles.js';

/** Every objective: name, the exact visible goal, and test(ctx) -> true/false. ctx has plan, hand, layout, rp, opts, res. */
export const OBJECTIVES = [
  { name: 'Borrowed Light', goal: 'Win the 4 with a stack', test: (c) => isStack(c.plan) && c.res.owners[c.layout.stakes.indexOf(4)] === 0 },
  { name: 'Two Ripples', goal: 'Win two lanterns with at least one Wake', test: (c) => won(c) >= 2 && c.res.you.wakes >= 1 },
  { name: 'Small Fry', goal: 'Earn at least 3 using ranks totaling at most 5', test: (c) => c.res.points[0] >= 3 && ranks(c) <= 5 },
  { name: 'Mirror Pool', goal: 'Win with a Twins stack', test: (c) => c.res.you.twins > 0 && c.res.owners[c.plan.lanes[0]] === 0 },
  { name: 'Far Banks', goal: 'Win both outer lanterns', test: (c) => c.res.owners[0] === 0 && c.res.owners[2] === 0 },
  { name: 'Crosscurrent', goal: 'Win two with both arrows active', test: (c) => won(c) >= 2 && c.res.you.wakes === 2 },
  { name: 'Thread the Needle', goal: 'Win the 4 by exactly one bid point', test: (c) => { const l = c.layout.stakes.indexOf(4); return c.res.owners[l] === 0 && c.res.rival.occupied[l] && c.res.you.bids[l] - c.res.rival.bids[l] === 1; } },
  { name: 'Afterglow', goal: 'Earn at least 5 without playing a six', test: (c) => c.res.points[0] >= 5 && c.plan.slots.every((s) => c.hand[s].rank !== 6), needs: (c) => c.hand.some((x) => x.rank === 6) },
  { name: 'Still Water', goal: 'Give the rival zero points', test: (c) => c.res.points[1] === 0, needs: (c) => new Set(c.rp.map((p) => p.lane)).size === 2 },
  { name: 'Silk Fan', goal: 'Win two with two suit matches', test: (c) => won(c) >= 2 && c.res.you.matches === 2 },
  { name: 'Backwash', goal: 'Win a contested lane that would tie or lose without Wake', test: (c) => { const dry = scorePlan(c.hand, c.plan, c.rp, c.layout, { ...c.opts, you: { noWake: true } }); return [0, 1, 2].some((l) => c.res.owners[l] === 0 && c.res.rival.occupied[l] && dry.owners[l] !== 0); } },
  { name: 'Perfect Night', goal: 'Earn 7 while the rival earns at most 2', test: (c) => c.res.points[0] >= 7 && c.res.points[1] <= 2 },
];

const won = (c) => c.res.owners.filter((o) => o === 0).length;
const ranks = (c) => c.plan.slots.reduce((n, s) => n + c.hand[s].rank, 0);

/** A board context for one plan against a match in its planning phase. */
export function contextFor(m, plan) {
  const hand = [...youHand(m)]; const layout = layoutOf(m); const rp = rivalPlaced(m); const opts = scoreOpts(m);
  return { plan, hand, layout, rp, opts, res: scorePlan(hand, plan, rp, layout, opts) };
}

/** Does this plan satisfy objective `index`? Pure; shared by the live game, the generator and the tests. */
export const succeeds = (index, m, plan) => {
  const ctx = contextFor(m, plan);
  const o = OBJECTIVES[index];
  return (!o.needs || o.needs(ctx)) && o.test(ctx);
};

/** Count winning plans among the 90 for a board. */
export const winningPlans = (index, m) => enumeratePlans(youHand(m)).filter((p) => succeeds(index, m, p));

/** Fresh tide-one board for a record or candidate: a fresh duel with no authored opener, one tide only. */
export const boardFor = (rec) => createMatch({ seed: rec.seed, rivalId: rec.rival, mode: 'riddle', tides: 1 });

/** A board's fingerprint: hand ids, layout and the rival's locked cards. */
export const fingerprint = (m) => JSON.stringify([youHand(m).map((c) => c.id), layoutOf(m), m.rivalCommit.map((c) => [c.card.id, c.lane])]);

/** Live progress text against the predicate for a staged plan, e.g. "Wins 1 lantern, needs 2". */
export function progressText(index, m, plan) {
  const ctx = contextFor(m, plan);
  const w = won(ctx);
  const o = OBJECTIVES[index];
  const ok = (!o.needs || o.needs(ctx)) && o.test(ctx);
  return `${ok ? 'GOAL MET' : 'Not yet'} • you ${ctx.res.points[0]} / rival ${ctx.res.points[1]} • lanterns won ${w}`;
}

export const PUZZLES = PUZZLE_RECORDS.map((rec, i) => ({ ...rec, index: i, ...OBJECTIVES[i] }));
