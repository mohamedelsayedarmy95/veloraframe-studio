import type { WeddingPalette } from "./schema";

/** Fixed type scale at 1080×1920. Arabic never receives letter-spacing. */
export const TYPE_SCALE = {
  display: 132,
  h1: 88,
  h2: 56,
  body: 38,
  caption: 28,
  micro: 22,
} as const;

export const LINE_HEIGHT = {
  display: 1.2,
  h1: 1.25,
  h2: 1.3,
  body: 1.7,
  caption: 1.55,
  micro: 1.5,
} as const;

export const FONT_FAMILY = {
  display: '"Amiri", "Archivo", Georgia, serif',
  body: '"Cairo", "NotoSansArabic", "Segoe UI", Tahoma, sans-serif',
  label: '"Tajawal", "Cairo", "Segoe UI", sans-serif',
  numeral: 'Archivo, "Cairo", "Segoe UI", sans-serif',
} as const;

export const SAFE = {
  outer: 80,
  storyTop: 180,
  storyBottom: 1740,
  phonePadding: 48,
  rsvpBottom: 1700,
} as const;

/**
 * Motion limits from the brief. Scene-level displacement is 32 px so the photo's
 * −8 px Ken Burns drift can never exceed the 40 px transition ceiling.
 */
export const MOTION = {
  maxRise: 24,
  maxSceneShift: 32,
  maxBlur: 6,
  maxBreathing: 2,
  photoScale: 1.08,
  photoDrift: 8,
} as const;

export const RADIUS = {
  card: 28,
  pill: 999,
} as const;

export const SHADOW = {
  card: "0 24px 70px rgba(43, 33, 24, 0.12)",
  phone: "0 40px 90px rgba(43, 33, 24, 0.28)",
  soft: "0 12px 36px rgba(43, 33, 24, 0.08)",
} as const;

export const GOLD_GRADIENT =
  "linear-gradient(135deg, #D9B66F 0%, #C69B4F 48%, #A97C34 100%)";
export const PAPER_GRADIENT =
  "linear-gradient(160deg, #FAF7F2 0%, #F7F4EE 55%, #ECEAE2 100%)";
export const FALLBACK_GRADIENT =
  "linear-gradient(150deg, #ECEAE2 0%, #FAF7F2 52%, #E3D6C2 100%)";

export const backdropGradient = (palette: WeddingPalette): string =>
  `radial-gradient(120% 80% at 82% 0%, ${palette.cream} 0%, ${palette.ivory} 48%, ${palette.sage} 100%)`;
