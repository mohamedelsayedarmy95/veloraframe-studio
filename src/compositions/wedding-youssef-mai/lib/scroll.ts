import { interpolate, spring } from "remotion";

/** Beat boundaries at the 1920-frame reference duration (32 s at 60 fps). */
export const REFERENCE_DURATION = 1920;
export const BEAT_BOUNDARIES = [0, 180, 540, 900, 1440, 1920] as const;
export const BEAT_OVERLAP = 30;

export interface BeatWindow {
  readonly start: number;
  readonly end: number;
  readonly length: number;
}

export interface SceneWindow extends BeatWindow {
  readonly sequenceStart: number;
  readonly sequenceLength: number;
  readonly overlap: number;
}

export function beatWindows(durationInFrames: number): BeatWindow[] {
  return BEAT_BOUNDARIES.slice(0, -1).map((start, index) => {
    const scaledStart = Math.round((start / REFERENCE_DURATION) * durationInFrames);
    const scaledEnd = Math.round(
      (BEAT_BOUNDARIES[index + 1] / REFERENCE_DURATION) * durationInFrames,
    );
    return {
      start: scaledStart,
      end: scaledEnd,
      length: scaledEnd - scaledStart,
    };
  });
}

/**
 * Sequences start before their beat so adjacent scenes crossfade. The overlap scales
 * with the composition duration and is shared by every scene for a single rhythm.
 */
export function sceneWindows(durationInFrames: number): SceneWindow[] {
  const overlap = Math.round((BEAT_OVERLAP / REFERENCE_DURATION) * durationInFrames);
  return beatWindows(durationInFrames).map((beat, index) => {
    const sequenceStart = index === 0 ? beat.start : Math.max(0, beat.start - overlap);
    return {
      ...beat,
      sequenceStart,
      sequenceLength: beat.end - sequenceStart,
      overlap,
    };
  });
}

/**
 * One master driver: frame → overdamped spring → clamped progress. The spring has a
 * damping ratio above 12, so it never overshoots and the scroll rail cannot jitter.
 */
export function masterScroll(
  frame: number,
  fps: number,
  durationInFrames: number,
): number {
  const config = { damping: 200, stiffness: 60, mass: 1 };
  const raw = spring({ frame, fps, durationInFrames, config });
  const end = spring({ frame: durationInFrames, fps, durationInFrames, config });
  if (end <= 0) return 0;
  return Math.min(1, raw / end);
}

/**
 * Linear elapsed-time progress for chrome that must read as a timeline (the beat rail).
 * The spring-driven master progress is intentionally not used here: it reaches 97% by
 * two thirds of the runtime, which would make the rail stall instead of advance.
 */
export function timelineProgress(
  frame: number,
  durationInFrames: number,
): number {
  return interpolate(frame, [0, Math.max(1, durationInFrames - 1)], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
}

export function scrollOffset(progress: number, distance: number): number {
  return interpolate(progress, [0, 1], [0, distance], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
}

export function sceneProgress(frame: number, start: number, end: number): number {
  if (end <= start) return 1;
  return interpolate(frame, [start, end], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
}
