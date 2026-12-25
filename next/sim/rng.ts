// Seeded RNG (mulberry32). The seed lives in the game state, so the save file
// carries it: reloading a save never rerolls a result.

export interface HasRng {
  rng: number;
}

/** Returns a float in [0, 1) and advances the state's RNG. */
export function rand(s: HasRng): number {
  let t = (s.rng = (s.rng + 0x6d2b79f5) >>> 0);
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

/** Integer in [min, max], inclusive. */
export function randInt(s: HasRng, min: number, max: number): number {
  return min + Math.floor(rand(s) * (max - min + 1));
}

export function chance(s: HasRng, p: number): boolean {
  return rand(s) < p;
}

export function pick<T>(s: HasRng, items: readonly T[]): T {
  return items[Math.floor(rand(s) * items.length)];
}

/** Picks a key with probability proportional to its weight. */
export function weighted<K extends string>(s: HasRng, weights: Record<K, number>): K {
  const entries = Object.entries(weights) as [K, number][];
  const total = entries.reduce((sum, [, w]) => sum + w, 0);
  let roll = rand(s) * total;
  for (const [key, w] of entries) {
    roll -= w;
    if (roll < 0) return key;
  }
  return entries[entries.length - 1][0];
}
