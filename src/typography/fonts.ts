import { loadFont as loadInter } from "@remotion/google-fonts/Inter";
import { loadFont as loadJetBrainsMono } from "@remotion/google-fonts/JetBrainsMono";
import { loadFont as loadArchivo } from "@remotion/google-fonts/Archivo";

// The Latin subset only, in the weights the code uses.
const interFont = loadInter("normal", {
  weights: ["300", "400", "500", "600", "700", "800", "900"],
  subsets: ["latin"],
  ignoreTooManyRequestsWarning: true,
});

const jetbrainsFont = loadJetBrainsMono("normal", {
  weights: ["400", "500", "700", "800"],
  subsets: ["latin"],
  ignoreTooManyRequestsWarning: true,
});

const archivoFont = loadArchivo("normal", {
  weights: ["700", "800", "900"],
  subsets: ["latin"],
  ignoreTooManyRequestsWarning: true,
});

/**
 * Font stacks with system fallbacks.
 */
export const FONT_FAMILIES = {
  /**
   * Default interface font.
   */
  sans: `${interFont.fontFamily}, -apple-system, BlinkMacSystemFont, "SF Pro Display", "SF Pro Text", "Segoe UI", Roboto, sans-serif`,

  /**
   * Monospaced, so changing numbers keep their width.
   */
  mono: `${jetbrainsFont.fontFamily}, "SF Mono", Menlo, Consolas, "Courier New", monospace`,

  /**
   * Large headlines.
   */
  display: `${archivoFont.fontFamily}, ${interFont.fontFamily}, -apple-system, sans-serif`,
} as const;

/**
 * Type sizes for 1080p video.
 */
export const TYPOGRAPHY_STYLES = {
  heroHeadline: {
    fontFamily: FONT_FAMILIES.display,
    fontSize: "96px",
    fontWeight: 800,
    lineHeight: 1.05,
    letterSpacing: "-0.035em",
  },
  sectionTitle: {
    fontFamily: FONT_FAMILIES.sans,
    fontSize: "64px",
    fontWeight: 700,
    lineHeight: 1.15,
    letterSpacing: "-0.025em",
  },
  featureTitle: {
    fontFamily: FONT_FAMILIES.sans,
    fontSize: "44px",
    fontWeight: 600,
    lineHeight: 1.25,
    letterSpacing: "-0.015em",
  },
  bodyLarge: {
    fontFamily: FONT_FAMILIES.sans,
    fontSize: "28px",
    fontWeight: 400,
    lineHeight: 1.45,
    letterSpacing: "-0.01em",
  },
  telemetryLabel: {
    fontFamily: FONT_FAMILIES.mono,
    fontSize: "18px",
    fontWeight: 500,
    lineHeight: 1.3,
    letterSpacing: "0.08em",
    textTransform: "uppercase" as const,
  },
  hudValue: {
    fontFamily: FONT_FAMILIES.mono,
    fontSize: "24px",
    fontWeight: 700,
    lineHeight: 1.2,
    letterSpacing: "0.02em",
  },
} as const;
