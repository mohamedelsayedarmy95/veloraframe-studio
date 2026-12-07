/**
 * Core engine rendering utilities.
 * SaveFix-specific factory functions moved to SaveFix package.
 */

export type FactoryRenderProfile = "preview" | "master";
export type FactoryFrameRange = [start: number, endInclusive: number];

/**
 * Returns the encoding parameters for a given render profile.
 * Pure engine function — no SaveFix dependencies.
 */
export function factoryEncoding(profile: FactoryRenderProfile, fps: number) {
  const master = profile === "master";
  if (master && fps !== 30) throw new Error("The master profile requires a 30 fps brief");
  return {
    codec: "h264" as const,
    colorSpace: "bt709" as const,
    pixelFormat: "yuv420p" as const,
    fps,
    crf: master ? 10 : 18,
    x264Preset: master ? "slow" as const : "fast" as const,
    h264Profile: master ? "high" as const : null,
  };
}