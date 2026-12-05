import { Easing } from "remotion";

/**
 * One spring per intent:
 * - enter: weighted arrival with a sub-3% settle.
 * - settle: no overshoot; used for pins, rules, and scene chrome.
 * - bloom: soft decorative overshoot; never applied to text.
 */
export const SPRING = {
  enter: { damping: 26, stiffness: 120, mass: 0.9 },
  settle: { damping: 200, stiffness: 90, mass: 1 },
  bloom: { damping: 18, stiffness: 80, mass: 1.1 },
} as const;

export const EASING = {
  enter: Easing.bezier(0.22, 1, 0.36, 1),
  settle: Easing.bezier(0.16, 1, 0.3, 1),
  exit: Easing.bezier(0.4, 0, 1, 1),
} as const;

export const BREATHING = {
  amplitudePx: 2,
  frequencyHz: 0.12,
} as const;

/** Imperceptible hold drift: ≤2 px at ≤0.12 Hz. */
export function breathing(
  frame: number,
  fps: number,
  amplitude: number = BREATHING.amplitudePx,
): number {
  return (
    Math.sin((frame / fps) * Math.PI * 2 * BREATHING.frequencyHz) * amplitude
  );
}
