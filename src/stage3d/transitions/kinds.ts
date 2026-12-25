/** Every way to get from one scene to the next. The number is the shader's branch (see Compositor.ts). */
export const TRANSITION_MODES = {
  cut: 0,
  dissolve: 1,
  noiseDissolve: 2,
  lightSweep: 3,
  glitchSlice: 4,
  zoomThrough: 5,
  /** The camera whips aside; both scenes smear into each other. */
  whipPan: 6,
  /** The next scene pushes this one out of the frame. */
  push: 7,
  /** A ring of light opens from the middle. */
  iris: 8,
  /** A clock hand sweeps around the frame. */
  clockWipe: 9,
  /** Slats turn over one after another. */
  blinds: 10,
  /** A wave through water runs out from the middle. */
  ripple: 11,
  /** A camera flash. */
  flash: 12,
  /** Light leaks into the film gate and burns through. */
  filmBurn: 13,
  /** Sheets of colour pour across, then the next scene. */
  inkWipe: 14,
  /** The picture spins up and lands in the next one. */
  spin: 15,
  /** The picture breaks into tiles that turn into the next one. */
  mosaic: 16,
} as const;
export type TransitionType = keyof typeof TRANSITION_MODES;
export const TRANSITIONS = Object.keys(TRANSITION_MODES) as [TransitionType, ...TransitionType[]];

/** Which way the picture moves, y up. */
export const DIRECTIONS = { left: [-1, 0], right: [1, 0], up: [0, 1], down: [0, -1] } as const;
