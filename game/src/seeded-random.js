// Deterministic pseudo-random generator (mulberry32) so every level
// layout is identical on every load and in every screenshot.
export function createSeededRandom(seed) {
  let state = (seed >>> 0) || 1;

  function nextFloat() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  function range(min, max) {
    return min + nextFloat() * (max - min);
  }

  function int(minInclusive, maxExclusive) {
    return minInclusive + Math.floor(nextFloat() * (maxExclusive - minInclusive));
  }

  function pick(items) {
    return items[Math.floor(nextFloat() * items.length)];
  }

  function shuffle(items) {
    const copy = items.slice();
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(nextFloat() * (i + 1));
      const tmp = copy[i];
      copy[i] = copy[j];
      copy[j] = tmp;
    }
    return copy;
  }

  return { nextFloat, range, int, pick, shuffle };
}

// Small integer hash of tile coordinates, used for stable per-tile
// stone variation without storing texture data.
export function hashTileCoordinates(x, y, salt) {
  let h = Math.imul(x + 1, 374761393) ^ Math.imul(y + 1, 668265263) ^ Math.imul(salt + 1, 2246822519);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
