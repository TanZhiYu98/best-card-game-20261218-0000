// Card faces and the two independent 48-card packs; every card is a plain frozen record with a unique instance id.
export const SUITS = ['Lotus', 'Moon', 'Reed', 'Ember'];
export const OWNER_YOU = 0;
export const OWNER_RIVAL = 1;
export const PACK_SIZE = 48;

/** Face index in canonical order: suit, then rank ascending, then left before right. */
export const faceIndex = (suit, rank, dir) => suit * 12 + (rank - 1) * 2 + (dir > 0 ? 1 : 0);

/** The card for an owner and face index; dir is -1 for a left arrow, +1 for a right arrow. */
export function makeCard(owner, face) {
  const suit = Math.floor(face / 12);
  const rank = Math.floor((face % 12) / 2) + 1;
  const dir = face % 2 === 1 ? 1 : -1;
  return Object.freeze({ id: owner * PACK_SIZE + face, owner, face, suit, rank, dir });
}

/** All 48 distinct faces for one side in canonical order. */
export const fullPack = (owner) => Array.from({ length: PACK_SIZE }, (_, face) => makeCard(owner, face));

/** Short readable name such as "Lotus 5 left". */
export const cardName = (c) => `${SUITS[c.suit]} ${c.rank} ${c.dir < 0 ? 'left' : 'right'}`;

/** Build a face index from a spec like ['Lotus', 4, -1]. */
export const faceOf = ([name, rank, dir]) => faceIndex(SUITS.indexOf(name), rank, dir);

/**
 * Deal a side: remove fixed opening faces, shuffle the rest once, then draw from the front into empty slots in
 * ascending order. Returns the zones with instance ids conserved across draw, hand, committed and discard.
 */
export function dealSide(owner, stream, shuffle, fixedFaces = null) {
  const pack = fullPack(owner);
  const fixed = fixedFaces ? fixedFaces.map((f) => pack[f]) : [];
  const rest = pack.filter((c) => !fixed.includes(c));
  shuffle(rest, stream);
  const zones = { draw: rest, hand: [null, null, null, null, null], committed: [], discard: [] };
  zones.hand.forEach((_, i) => { zones.hand[i] = fixed[i] ?? zones.draw.shift(); });
  return zones;
}

/** Fill every empty hand slot, ascending, from the front of the draw pile. Returns the slots that were refilled. */
export function refill(zones) {
  const filled = [];
  zones.hand.forEach((c, i) => {
    if (c === null && zones.draw.length > 0) { zones.hand[i] = zones.draw.shift(); filled.push(i); }
  });
  return filled;
}

/** Total distinct instance ids across all zones; used by tests to prove conservation. */
export function zoneIds(zones) {
  return [...zones.draw, ...zones.hand.filter(Boolean), ...zones.committed, ...zones.discard].map((c) => c.id);
}
