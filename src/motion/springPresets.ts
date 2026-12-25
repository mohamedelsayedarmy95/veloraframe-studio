import { spring, SpringConfig, measureSpring } from "remotion";

/**
 * Named spring configurations. The names describe the feel and are part of the FilmSpec API.
 */
export const SPRING_PRESETS = {
  /**
   * General-purpose spring with a small overshoot.
   */
  appleDefault: {
    mass: 1,
    stiffness: 300,
    damping: 25,
    overshootClamping: false,
  },

  /**
   * Heavier entrance for a scene's main subject.
   */
  appleHero: {
    mass: 1.2,
    stiffness: 170,
    damping: 22,
    overshootClamping: false,
  },

  /**
   * Panels and drawers. Overshoot is clamped.
   */
  appleSheet: {
    mass: 1,
    stiffness: 240,
    damping: 28,
    overshootClamping: true,
  },

  /**
   * Visible bounce for badges and checkmarks.
   * Measured: overshoot <= 11%, settle time <= 25 frames @ 60fps.
   */
  appleBouncy: {
    mass: 0.8,
    stiffness: 380,
    damping: 20.5,
    overshootClamping: false,
  },

  /**
   * Fast settle for carousels and tab switches.
   */
  appleSnappy: {
    mass: 0.9,
    stiffness: 360,
    damping: 26,
    overshootClamping: false,
  },

  /**
   * Press feedback, under 200 ms.
   */
  appleMicro: {
    mass: 0.5,
    stiffness: 550,
    damping: 38,
    overshootClamping: true,
  },

  /**
   * Slow, soft motion for calm scenes.
   */
  headspaceGentle: {
    mass: 1.4,
    stiffness: 110,
    damping: 19,
    overshootClamping: false,
  },

  /**
   * Stiff and clamped, for meters and readouts.
   */
  teslaTelemetry: {
    mass: 0.7,
    stiffness: 450,
    damping: 32,
    overshootClamping: true,
  },

  /**
   * Elastic expansion for shapes that morph.
   * Measured: overshoot <= 12%, settle time <= 32 frames @ 60fps.
   */
  spatialElastic: {
    mass: 1,
    stiffness: 220,
    damping: 17,
    overshootClamping: false,
  },

  /**
   * Momentum decay for swipes and quick reveals.
   */
  inertiaDecay: {
    mass: 1.1,
    stiffness: 320,
    damping: 27,
    overshootClamping: false,
  },
} as const satisfies Record<string, SpringConfig>;

export type SpringPresetName = keyof typeof SPRING_PRESETS;

export interface AppSpringOptions {
  frame: number;
  fps: number;
  preset?: SpringPresetName;
  config?: Partial<SpringConfig>;
  delay?: number;
  from?: number;
  to?: number;
  durationInFrames?: number;
}

/**
 * Calculates a normalized spring value [0 -> 1] or mapped between custom bounds.
 * Depends only on the frame.
 */
export function appSpring({
  frame,
  fps,
  preset = "appleDefault",
  config,
  delay = 0,
  from = 0,
  to = 1,
  durationInFrames,
}: AppSpringOptions): number {
  const baseConfig = SPRING_PRESETS[preset];
  const mergedConfig: SpringConfig = {
    ...baseConfig,
    ...config,
  };

  return spring({
    frame: frame - delay,
    fps,
    config: mergedConfig,
    from,
    to,
    durationInFrames,
  });
}

/**
 * Frames a preset takes to settle, for sequencing what follows it.
 */
export function getPresetDurationInFrames(preset: SpringPresetName, fps: number, threshold = 0.001): number {
  return measureSpring({
    fps,
    config: SPRING_PRESETS[preset],
    threshold,
  });
}
