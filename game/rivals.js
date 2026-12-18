// Six rivals. Each scores the same 90 placements from public information only (its own hand and the layout) and locks one.
import { evaluateSide } from './bids.js';
import { enumeratePlans, placedFrom } from './plans.js';

const CAP = 9;
const capped = (n) => Math.min(n, CAP);

export const RIVALS = [
  { id: 'sumi', name: 'Sumi', animal: 'catfish', habit: 'Hoards high cards', color: '#e8e2d0' },
  { id: 'pip', name: 'Pip', animal: 'kingfisher', habit: 'Chases the four', color: '#ff6b4a' },
  { id: 'moss', name: 'Moss', animal: 'turtle', habit: 'Builds towers', color: '#8fd16a' },
  { id: 'rill', name: 'Rill', animal: 'carp', habit: 'Rides currents', color: '#5ad0e6' },
  { id: 'halo', name: 'Halo', animal: 'crane', habit: 'Follows colors', color: '#f2c14e' },
  { id: 'nacre', name: 'Nacre', animal: 'eel', habit: 'Protects a lead', color: '#d9b8ff' },
];
export const rivalById = (id) => RIVALS.find((r) => r.id === id) ?? RIVALS[0];

/** Integer utility of one placed pair for a rival profile; `ahead` is true when the rival is not behind on points. */
export function utility(profile, placed, layout, ahead) {
  const side = evaluateSide(placed, layout);
  const rankSum = placed.reduce((n, p) => n + p.card.rank, 0);
  let u = 0;
  for (let l = 0; l < 3; l += 1) if (side.occupied[l]) u += layout.stakes[l] * capped(side.bids[l]);
  u -= rankSum;
  const lanes = new Set(placed.map((p) => p.lane));
  const stacked = lanes.size === 1;
  const four = layout.stakes.indexOf(4);
  switch (profile) {
    case 'sumi': u -= 2 * rankSum; break;
    case 'pip': if (side.occupied[four]) u += 4 * capped(side.bids[four]); break;
    case 'moss': if (stacked) u += 22 + (side.twins ? 6 : 0); break;
    case 'rill': u += 8 * side.wakes; break;
    case 'halo': u += 7 * side.matches + (stacked ? 0 : 4); break;
    case 'nacre':
      if (ahead) {
        if (!stacked) u += 3 * Math.min(...[0, 1, 2].filter((l) => side.occupied[l]).map((l) => side.bids[l]));
      } else {
        if (side.occupied[four]) u += 2 * capped(side.bids[four]);
        u += 6 * side.wakes;
      }
      break;
    default: break;
  }
  return { u, side, rankSum };
}

/**
 * Choose the rival's plan from its five-slot hand. Ties: higher minimum occupied bid, lower rank sum, then lexicographic
 * order of slots and lanes (enumeration order, first wins). Returns {plan, utility} without reading the player's hand.
 */
export function choosePlan(profile, hand, layout, ahead) {
  let best = null;
  for (const plan of enumeratePlans(hand)) {
    const placed = placedFrom(hand, plan);
    const { u, side, rankSum } = utility(profile, placed, layout, ahead);
    const minBid = Math.min(...[0, 1, 2].filter((l) => side.occupied[l]).map((l) => side.bids[l]));
    const row = { plan, u, minBid, rankSum };
    if (!best || u > best.u || (u === best.u && (minBid > best.minBid || (minBid === best.minBid && rankSum < best.rankSum)))) best = row;
  }
  return best;
}
