import React from "react";
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from "remotion";
import { appSpring } from "../motion/springPresets";
import type { Palette } from "../stage3d/schema";
import { cssColor } from "./layout";
import type { Anchor, OverlayElement } from "./schema";

/** What stands between a 2D element and the picture behind it, so that text stays readable. */

type Backdrop = NonNullable<OverlayElement["backdrop"]>;

const alpha = (hex: string, a: number) =>
  hex +
  Math.round(255 * Math.min(1, Math.max(0, a)))
    .toString(16)
    .padStart(2, "0");

/** Where the shade starts and how far it reaches. Eased stops, so the end of the gradient is not visible. */
export function scrimGradient(anchor: Anchor, color: string, strength: number): string {
  const stops = [0, 0.2, 0.4, 0.6, 0.8, 1].map((x) => [x, strength * (1 - x * x * (3 - 2 * x))] as const);
  const ramp = (reach: number) => stops.map(([x, a]) => `${alpha(color, a)} ${(x * reach).toFixed(1)}%`).join(", ");
  if (anchor === "center") return `radial-gradient(ellipse 75% 60% at 50% 50%, ${ramp(100)})`;
  if (anchor === "left" || anchor === "right")
    return `linear-gradient(to ${anchor === "left" ? "right" : "left"}, ${ramp(70)})`;
  return `linear-gradient(to ${anchor.startsWith("top") ? "bottom" : "top"}, ${ramp(62)})`;
}

export const Scrim: React.FC<{ backdrop: Backdrop; anchor: Anchor; palette: Palette; opacity: number }> = ({
  backdrop,
  anchor,
  palette,
  opacity,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const enter = Math.min(1, appSpring({ frame, fps, preset: "appleHero" }));
  return (
    <AbsoluteFill
      style={{
        backgroundImage: scrimGradient(anchor, cssColor(backdrop.color, palette), backdrop.strength),
        opacity: opacity * enter,
      }}
    />
  );
};

export function plateStyle(
  backdrop: Backdrop,
  palette: Palette,
  frame: { width: number; height: number },
): React.CSSProperties {
  const unit = Math.min(frame.width, frame.height);
  return {
    backgroundColor: alpha(cssColor(backdrop.color, palette), backdrop.strength),
    borderRadius: unit * 0.018,
    padding: `${unit * 0.016}px ${unit * 0.03}px`,
  };
}
