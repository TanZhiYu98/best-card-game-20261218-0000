// The one evaluator: stack, Twins, matching suit and directional Wake, then lane winners. Pure; never touches state.
export const SUIT_BONUS = 2;
export const TWINS_BONUS = 2;
export const WAKE_BONUS = 2;
/** Tide-pool current: added to every occupied rival lane on fresh duels. Probe: +1 left greedy at 98%, +2 brought it to ~88%. */
export const RIVAL_LANE_BONUS = 2;

/**
 * Evaluate one side. `placed` is a list of {card, lane} in slot order. Returns per-lane bid totals, an occupancy flag,
 * a named breakdown for each lane and the count of active arrows.
 */
export function evaluateSide(placed, layout, opts = {}) {
  const bids = [0, 0, 0];
  const occupied = [false, false, false];
  const parts = [[], [], []];
  const wakeBonus = opts.wakeBonus ?? WAKE_BONUS;
  const twinsBonus = opts.twinsBonus ?? TWINS_BONUS;
  let matches = 0;
  let wakes = 0;
  let twins = 0;
  for (const { card, lane } of placed) {
    occupied[lane] = true;
    bids[lane] += card.rank;
    parts[lane].push({ kind: 'rank', value: card.rank, src: card.rank });
    if (card.suit === layout.suits[lane]) {
      bids[lane] += SUIT_BONUS; matches += 1;
      parts[lane].push({ kind: 'suit', value: SUIT_BONUS, src: card.rank });
    }
  }
  if (placed.length === 2 && placed[0].lane === placed[1].lane) {
    if (placed[0].card.rank === placed[1].card.rank) {
      const lane = placed[0].lane;
      bids[lane] += twinsBonus; twins += 1;
      parts[lane].push({ kind: 'twins', value: twinsBonus, src: placed[0].card.rank });
    }
  } else if (placed.length === 2 && !opts.noWake) {
    for (let i = 0; i < 2; i += 1) {
      const me = placed[i];
      const other = placed[1 - i];
      if (me.lane + me.card.dir === other.lane) {
        bids[other.lane] += wakeBonus; wakes += 1;
        parts[other.lane].push({ kind: 'wake', value: wakeBonus, src: me.card.rank });
      }
    }
  }
  if (opts.laneBonus) {
    for (let l = 0; l < 3; l += 1) if (occupied[l]) { bids[l] += opts.laneBonus; parts[l].push({ kind: 'edge', value: opts.laneBonus, src: 0 }); }
  }
  return { bids, occupied, parts, matches, wakes, twins };
}

/**
 * Resolve a tide. Higher occupied bid takes the stake; a positive tie belongs to the rival; two empty lanes release the
 * lantern. `you` and `rival` are lists of {card, lane}. Returns sides, owners (0 you, 1 rival, -1 unclaimed) and points.
 */
export function resolveTide(you, rival, layout, opts = {}) {
  const a = evaluateSide(you, layout, opts.you ?? opts);
  const b = evaluateSide(rival, layout, { ...(opts.rival ?? opts), laneBonus: opts.rivalLaneBonus ?? 0 });
  const owners = [-1, -1, -1];
  const points = [0, 0];
  const wins = [];
  for (let lane = 0; lane < 3; lane += 1) {
    if (!a.occupied[lane] && !b.occupied[lane]) continue;
    owners[lane] = !b.occupied[lane] || (a.occupied[lane] && a.bids[lane] > b.bids[lane]) ? 0 : 1;
    points[owners[lane]] += layout.stakes[lane];
    wins.push({ lane, owner: owners[lane], stake: layout.stakes[lane] });
  }
  return { you: a, rival: b, owners, points, wins, margin: points[0] - points[1] };
}

/** Human line for a bid breakdown, e.g. "5 +2 suit +2 wake". */
export const describeParts = (parts) => parts.map((p) => (p.kind === 'rank' ? String(p.value) : `+${p.value} ${p.kind}`)).join(' ');
