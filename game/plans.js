// Plans: a plan is two hand slots (ascending) and a lane for each. Enumerates all 90, edits drafts safely and compares stack with split.
import { resolveTide } from './bids.js';

export const LANE_KEYS = ['A', 'S', 'D'];
export const LANE_NAMES = ['left', 'middle', 'right'];

/** All 90 legal plans for a five-slot hand in canonical order (slots lexicographic, then lanes). Empty slots are skipped. */
export function enumeratePlans(hand) {
  const out = [];
  for (let i = 0; i < hand.length; i += 1) {
    for (let j = i + 1; j < hand.length; j += 1) {
      if (!hand[i] || !hand[j]) continue;
      for (let li = 0; li < 3; li += 1) for (let lj = 0; lj < 3; lj += 1) out.push({ slots: [i, j], lanes: [li, lj] });
    }
  }
  return out;
}

/** The placed list ({card, lane} in slot order) for a plan against a hand. */
export const placedFrom = (hand, plan) => plan.slots.map((s, k) => ({ card: hand[s], lane: plan.lanes[k], slot: s }));

export const isStack = (plan) => plan.lanes[0] === plan.lanes[1];

/** Turn a draft (list of {slot, lane} in any order) into a plan, or null if it is not complete. */
export function draftToPlan(draft) {
  if (draft.length !== 2) return null;
  const [a, b] = [...draft].sort((x, y) => x.slot - y.slot);
  return { slots: [a.slot, b.slot], lanes: [a.lane, b.lane] };
}

export const planToDraft = (plan) => plan.slots.map((slot, k) => ({ slot, lane: plan.lanes[k] }));

/**
 * Validate and apply one placement to a draft: put the card in `slot` onto `lane`. Returns a new draft or null when
 * illegal (empty slot, bad lane, third card). Moving an existing card costs no extra cast.
 */
export function placeInDraft(draft, hand, slot, lane) {
  if (!Number.isInteger(slot) || slot < 0 || slot >= hand.length || !hand[slot]) return null;
  if (!Number.isInteger(lane) || lane < 0 || lane > 2) return null;
  const rest = draft.filter((d) => d.slot !== slot);
  if (rest.length >= 2) return null;
  return [...rest, { slot, lane }];
}

export const removeFromDraft = (draft, slot) => draft.filter((d) => d.slot !== slot);

/** Score a plan against a locked rival placement and layout; returns the resolveTide record. */
export function scorePlan(hand, plan, rivalPlaced, layout, opts) {
  return resolveTide(placedFrom(hand, plan), rivalPlaced, layout, opts);
}

/** Sum of the printed ranks a plan spends. */
const spent = (hand, plan) => plan.slots.reduce((n, s) => n + hand[s].rank, 0);

/** True when plan `a` beats plan `b`: margin, own points, lower spent ranks, then canonical order (b came first on equal). */
function better(a, b) {
  if (a.margin !== b.margin) return a.margin > b.margin;
  if (a.own !== b.own) return a.own > b.own;
  return a.spent < b.spent;
}

/** Rank every plan, best first, with the advice tie-breaks. Canonical order resolves any remaining equality. */
export function rankPlans(hand, rivalPlaced, layout, opts) {
  const rows = enumeratePlans(hand).map((plan, order) => {
    const r = scorePlan(hand, plan, rivalPlaced, layout, opts);
    return { plan, order, margin: r.margin, own: r.points[0], foe: r.points[1], spent: spent(hand, plan), result: r };
  });
  rows.sort((a, b) => (better(a, b) ? -1 : better(b, a) ? 1 : a.order - b.order));
  return rows;
}

/** The best stack and best split by the advice order; either may be absent if the hand has fewer than two cards. */
export function adviseMoves(hand, rivalPlaced, layout, opts) {
  const rows = rankPlans(hand, rivalPlaced, layout, opts);
  return { stack: rows.find((r) => isStack(r.plan)) ?? null, split: rows.find((r) => !isStack(r.plan)) ?? null, best: rows[0] ?? null, rows };
}

/** True when stack and split differ by at most two margin points and save different cards. */
export function isRealTrade(advice) {
  const { stack, split } = advice;
  if (!stack || !split) return false;
  const keepA = [0, 1, 2, 3, 4].filter((i) => !stack.plan.slots.includes(i)).join();
  const keepB = [0, 1, 2, 3, 4].filter((i) => !split.plan.slots.includes(i)).join();
  return Math.abs(stack.margin - split.margin) <= 2 && keepA !== keepB;
}

/** Name a split for the move button: arrows for adjacent lanes, positions otherwise. */
export function splitName(plan, hand) {
  const [a, b] = plan.lanes;
  if (Math.abs(a - b) === 1) {
    const [l, r] = a < b ? [hand[plan.slots[0]], hand[plan.slots[1]]] : [hand[plan.slots[1]], hand[plan.slots[0]]];
    const arrow = (c) => (c.dir < 0 ? '←' : '→');
    return `SPLIT ${arrow(l)}${arrow(r)}`;
  }
  return `SPLIT ${LANE_NAMES[Math.min(a, b)].toUpperCase()}+${LANE_NAMES[Math.max(a, b)].toUpperCase()}`;
}
