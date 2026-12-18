// Seeded streams: FNV-1a labelled seeds, xorshift32 output, rejection-sampled uniform indices and a Fisher-Yates shuffle.
export const VERSION = 'koiwake-1';

/** Parse a decimal unsigned 32-bit seed (zero allowed); null when the text is not one. */
export function parseSeed(text) {
  if (typeof text !== 'string' || !/^\d{1,10}$/.test(text)) return null;
  const n = Number(text);
  return n <= 4294967295 ? n : null;
}

/** Stable FNV-1a 32-bit hash of the UTF-8 bytes of a string. */
export function fnv1a(text) {
  let h = 0x811c9dc5;
  const bytes = new TextEncoder().encode(text);
  for (let i = 0; i < bytes.length; i += 1) h = Math.imul(h ^ bytes[i], 0x01000193) >>> 0;
  return h >>> 0;
}

/** A stream seeded from version, seed, stop and label; exposes its state so it can be saved and compared. */
export function makeStream(seed, stop, label) {
  let x = fnv1a(`${VERSION}/${seed >>> 0}/${stop}/${label}`) || 1;
  const stream = {
    next() {
      x ^= x << 13; x >>>= 0;
      x ^= x >>> 17;
      x ^= x << 5; x >>>= 0;
      return x;
    },
    /** Uniform integer from 0 through n-1 with no modulo bias. */
    index(n) {
      const limit = Math.floor(4294967295 / n) * n;
      for (;;) {
        const v = stream.next() - 1;
        if (v < limit) return v % n;
      }
    },
    state: () => x,
  };
  return stream;
}

/** In-place shuffle from the last position toward the first, each swapped with a uniform position from 0 through itself. */
export function shuffle(list, stream) {
  for (let i = list.length - 1; i > 0; i -= 1) {
    const j = stream.index(i + 1);
    const t = list[i]; list[i] = list[j]; list[j] = t;
  }
  return list;
}

/** Next displayed seed for New Deal: increments modulo 2^32. */
export const nextSeed = (seed) => (seed + 1) >>> 0;
