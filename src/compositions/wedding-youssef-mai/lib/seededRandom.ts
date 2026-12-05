const UINT32_RANGE = 4_294_967_296;

/** Documented production seed ("WEDD" in ASCII) for all deterministic decoration. */
export const WEDDING_SEED = 0x5745_4444;

/**
 * Mulberry32-style integer hash. The same seed always returns the same value in the
 * Node test runner, the Studio preview, and the renderer. No wall clock is involved.
 */
export function seededRandom(seed: number): number {
  let value = (seed + 0x6d2b_79f5) >>> 0;
  value = Math.imul(value ^ (value >>> 15), value | 1);
  value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
  return ((value ^ (value >>> 14)) >>> 0) / UINT32_RANGE;
}

export function seededRange(seed: number, min: number, max: number): number {
  return min + seededRandom(seed) * (max - min);
}
