import { z } from "zod";
import type { SpringPresetName } from "../motion/springPresets";
import type { Reveal, TypeRole } from "../layer2d/schema";
import type { LightingSpec, Palette, PostOverride, TransitionSpec } from "../stage3d/schema";

/**
 * Looks carry the taste: palette, type system, motion feel, default lighting, post and transitions.
 * A FilmSpec names a look and overrides only what it must.
 */

export interface TypeStyle {
  /** Key into FONT_FAMILIES. */
  family: "display" | "sans" | "mono";
  weight: number;
  /** Size as a fraction of the frame's short side, so type scales with the frame. */
  size: number;
  tracking: number; // em
  lineHeight: number;
  uppercase?: boolean;
}

export interface Look {
  id: string;
  palette: Palette;
  type: Record<TypeRole, TypeStyle>;
  reveal: Reveal;
  spring: SpringPresetName;
  lighting: LightingSpec["rig"];
  transition: TransitionSpec["type"];
  post: PostOverride;
}

const TYPE_BASE: Record<TypeRole, TypeStyle> = {
  display: { family: "display", weight: 800, size: 0.1, tracking: -0.03, lineHeight: 1.02 },
  headline: { family: "sans", weight: 700, size: 0.066, tracking: -0.025, lineHeight: 1.08 },
  title: { family: "sans", weight: 600, size: 0.046, tracking: -0.015, lineHeight: 1.15 },
  body: { family: "sans", weight: 400, size: 0.028, tracking: -0.005, lineHeight: 1.4 },
  label: { family: "mono", weight: 500, size: 0.018, tracking: 0.14, lineHeight: 1.3, uppercase: true },
  numeric: { family: "display", weight: 800, size: 0.12, tracking: -0.02, lineHeight: 1 },
};

export const LOOKS = {
  cyber: {
    id: "cyber",
    palette: {
      base: "#04060a",
      surface: "#0c1624",
      ink: "#e8edf2",
      primary: "#22d3ee",
      accent: "#a3ff12",
      glow: "#eaf4ff",
    },
    type: TYPE_BASE,
    reveal: "scramble",
    spring: "teslaTelemetry",
    lighting: "neonGels",
    transition: "glitchSlice",
    post: {
      toneMapping: "aces",
      bloom: { intensity: 1.1, threshold: 0.9 },
      vignette: { darkness: 0.6, offset: 0.28 },
      grain: 0.035,
    },
  },
  keynote: {
    id: "keynote",
    palette: {
      base: "#030303",
      surface: "#141416",
      ink: "#f5f5f7",
      primary: "#2997ff",
      accent: "#bf5af2",
      glow: "#ffffff",
    },
    type: {
      ...TYPE_BASE,
      display: { family: "sans", weight: 700, size: 0.1, tracking: -0.04, lineHeight: 1.02 },
      numeric: { family: "sans", weight: 700, size: 0.12, tracking: -0.04, lineHeight: 1 },
    },
    reveal: "maskedRise",
    spring: "appleHero",
    lighting: "studioSoftbox",
    transition: "dissolve",
    post: {
      toneMapping: "agx",
      bloom: { intensity: 0.6, threshold: 0.95 },
      vignette: { darkness: 0.45, offset: 0.3 },
      grain: 0.02,
    },
  },
  studio: {
    id: "studio",
    palette: {
      base: "#dadde7",
      surface: "#f9f7f1",
      ink: "#172039",
      primary: "#244bca",
      accent: "#244bca",
      glow: "#f4f4ff",
    },
    type: {
      ...TYPE_BASE,
      display: { family: "display", weight: 700, size: 0.079, tracking: -0.035, lineHeight: 0.99 },
      headline: { family: "display", weight: 700, size: 0.066, tracking: -0.03, lineHeight: 1.03 },
      body: { family: "sans", weight: 500, size: 0.029, tracking: -0.008, lineHeight: 1.28 },
      label: { family: "mono", weight: 500, size: 0.018, tracking: 0.11, lineHeight: 1.25, uppercase: true },
    },
    reveal: "maskedRise",
    spring: "appleHero",
    lighting: "studioSoftbox",

    transition: "cut",
    post: { toneMapping: "agx", exposure: 1.08, bloom: false, dof: false, vignette: false, grain: 0 },
  },
  /** Black, warm metal and one hard light. For precious things. */
  luxe: {
    id: "luxe",
    palette: {
      base: "#080605",
      surface: "#1a1410",
      ink: "#f6ead6",
      primary: "#d9a94e",
      accent: "#8c5a2b",
      glow: "#ffe6b8",
    },
    type: {
      ...TYPE_BASE,
      display: { family: "sans", weight: 300, size: 0.092, tracking: 0.02, lineHeight: 1.08 },
      headline: { family: "sans", weight: 300, size: 0.06, tracking: 0.01, lineHeight: 1.16 },
      title: { family: "sans", weight: 400, size: 0.042, tracking: 0.01, lineHeight: 1.22 },
      label: { family: "sans", weight: 500, size: 0.017, tracking: 0.32, lineHeight: 1.3, uppercase: true },
      numeric: { family: "sans", weight: 200, size: 0.13, tracking: -0.02, lineHeight: 1 },
    },
    reveal: "blurIn",
    spring: "appleHero",
    lighting: "singleKey",
    transition: "lightSweep",
    post: {
      toneMapping: "agx",
      bloom: { intensity: 0.7, threshold: 0.9 },
      vignette: { darkness: 0.6, offset: 0.26 },
      grain: 0.03,
      grade: { temperature: 0.12, contrast: 0.22, split: 0.35, shadows: "#1a1030", highlights: "#ffd28a" },
    },
  },
  /** Daylight colour and friendly motion. For apps, food, children, anything cheerful. */
  playful: {
    id: "playful",
    palette: {
      base: "#fff3e2",
      surface: "#ffffff",
      ink: "#2b1b4d",
      primary: "#ff5d73",
      accent: "#3ddbc4",
      glow: "#ffd23f",
    },
    type: {
      ...TYPE_BASE,
      display: { family: "display", weight: 800, size: 0.112, tracking: -0.035, lineHeight: 0.98 },
      label: { family: "sans", weight: 700, size: 0.021, tracking: 0.04, lineHeight: 1.3 },
    },
    reveal: "maskedRise",
    spring: "appleBouncy",
    lighting: "highKey",
    transition: "inkWipe",
    post: {
      toneMapping: "agx",
      exposure: 1.12,
      bloom: false,
      dof: false,
      vignette: false,
      grain: 0,
      grade: { saturation: 1.3, contrast: 0.12 },
    },
  },
  /** Dusk colours, haze and lens flares. For music, travel and mood. */
  dusk: {
    id: "dusk",
    palette: {
      base: "#0c0716",
      surface: "#231238",
      ink: "#ffeadf",
      primary: "#ff6b4a",
      accent: "#8a5bff",
      glow: "#ffc48a",
    },
    type: TYPE_BASE,
    reveal: "blurIn",
    spring: "appleHero",
    lighting: "sunset",
    transition: "filmBurn",
    post: {
      toneMapping: "aces",
      bloom: { intensity: 1, threshold: 0.85 },
      vignette: { darkness: 0.55, offset: 0.28 },
      grain: 0.045,
      streaks: { intensity: 0.3, color: "#ff9e6b" },
      grade: { temperature: 0.15, split: 0.55, shadows: "#2a1470", highlights: "#ffb072", fade: 0.35 },
    },
  },
  /** Black and white, hard shadows, visible grain. */
  noir: {
    id: "noir",
    palette: {
      base: "#060606",
      surface: "#161616",
      ink: "#f2f2f2",
      primary: "#f2f2f2",
      accent: "#8a8a8a",
      glow: "#ffffff",
    },
    type: {
      ...TYPE_BASE,
      display: { family: "display", weight: 800, size: 0.12, tracking: -0.045, lineHeight: 0.94, uppercase: true },
    },
    reveal: "maskedRise",
    spring: "teslaTelemetry",
    lighting: "singleKey",
    transition: "flash",
    post: {
      toneMapping: "aces",
      bloom: { intensity: 0.5, threshold: 0.95 },
      vignette: { darkness: 0.7, offset: 0.22 },
      grain: 0.09,
      grade: { saturation: 0, contrast: 0.45 },
    },
  },
  /** Calm greens and soft daylight. For health, food and sustainability. */
  organic: {
    id: "organic",
    palette: {
      base: "#e9ebdf",
      surface: "#fbfaf4",
      ink: "#20301f",
      primary: "#4d7c4a",
      accent: "#d98b4a",
      glow: "#fff6dc",
    },
    type: {
      ...TYPE_BASE,
      display: { family: "sans", weight: 600, size: 0.094, tracking: -0.035, lineHeight: 1.04 },
      label: { family: "sans", weight: 600, size: 0.018, tracking: 0.08, lineHeight: 1.3 },
    },
    reveal: "maskedRise",
    spring: "appleDefault",
    lighting: "goldenHour",
    transition: "ripple",
    post: {
      toneMapping: "agx",
      exposure: 1.1,
      bloom: false,
      vignette: false,
      grain: 0.012,
      grade: { temperature: 0.08, saturation: 1.12 },
    },
  },
} satisfies Record<string, Look>;

export type LookId = keyof typeof LOOKS;
export const LookIdSchema = z.enum(Object.keys(LOOKS) as [LookId, ...LookId[]]);
