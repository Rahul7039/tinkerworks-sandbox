// Tinkerworks — a tiny seeded random generator so screenshot scenes stage
// deterministically: the same seed always builds the same frame.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function random() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Shuffle-free pick: an integer in [0, n). */
export function pickInt(random, n) {
  return Math.floor(random() * n);
}
