// Motion timelines sampled from wall time. Rules never read these; they only decide how a state change is shown.
export const DEAL_STEP = 48;
export const DEAL_TIME = 260;
export const RESOLVE_TIME = 2300;

export const clamp01 = (u) => Math.max(0, Math.min(1, u));
export const lerp = (a, b, u) => a + (b - a) * u;
export const easeOut = (u) => 1 - (1 - u) ** 3;
/** Overshoot-and-settle curve: passes the target by a small fraction, then returns. */
export const easeBack = (u, s = 1.9) => 1 + (s + 1) * (u - 1) ** 3 + s * (u - 1) ** 2;

/**
 * Pose of a dealt card: curved path from the deck, rotating from +/-9 degrees, flipping by squeezing its width at the
 * halfway point, overshooting the landing by about 5 px and settling. `index` staggers each card by 48 ms.
 */
export function dealPose(elapsed, index, from, to, reduced) {
  if (reduced) return { x: to.x, y: to.y, rot: 0, sx: 1, faceUp: true, lift: 0, hidden: false };
  const u = (elapsed - index * DEAL_STEP) / DEAL_TIME;
  if (u <= 0) return { x: from.x, y: from.y, rot: 0, sx: 1, faceUp: false, lift: 0, hidden: elapsed < 0 };
  const k = clamp01(u);
  const e = easeBack(k, 0.9);
  const dx = to.x - from.x; const dy = to.y - from.y;
  const over = k < 1 ? 5 * Math.sin(k * Math.PI) * Math.sign(dy || 1) : 0;
  return {
    x: from.x + dx * e, y: from.y + dy * e - Math.sin(k * Math.PI) * 46 + over,
    rot: ((index % 2 ? 9 : -9) * Math.PI / 180) * (1 - k), sx: Math.max(0.02, Math.abs(Math.cos(k * Math.PI))), faceUp: k >= 0.5,
    lift: 0, hidden: false, done: u >= 1,
  };
}

/** Milliseconds a whole dealt row needs, so presentation can hold input until the last card lands. */
export const dealDuration = (count) => (count - 1) * DEAL_STEP + DEAL_TIME + 80;

/** Phases of the lock-in resolution at elapsed ms: bell, lanterns turning 140 ms apart, totals rolling, cards sweeping out. */
export function resolveFrame(elapsed, reduced) {
  if (reduced) return { bell: elapsed < 400 ? 1 : 0, lanes: [1, 1, 1], roll: 1, sweep: elapsed > 900 ? 1 : 0, done: elapsed >= 900 };
  const lane = (i) => clamp01((elapsed - 350 - i * 140) / 260);
  return {
    bell: clamp01(1 - elapsed / 700), lanes: [lane(0), lane(1), lane(2)], roll: easeOut(clamp01((elapsed - 900) / 650)),
    sweep: clamp01((elapsed - 1700) / 450), done: elapsed >= RESOLVE_TIME,
  };
}

/** Result-screen breach: the hero fish rises over 500 ms and the gold droplets follow with gravity. */
export const breach = (elapsed, reduced) => (reduced ? 1 : easeOut(clamp01(elapsed / 500)));
