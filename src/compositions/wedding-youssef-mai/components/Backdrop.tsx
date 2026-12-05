import React from "react";
import { AbsoluteFill } from "remotion";
import { backdropGradient } from "../styles";
import type { WeddingPalette } from "../schema";
import { ParticleField } from "./ParticleField";

export interface BackdropProps {
  readonly palette: WeddingPalette;
  readonly progress: number;
}

/**
 * Three parallax layers at 0.2 / 0.5 / 1.0: the sage wash, the paper grain and frame,
 * and the drifting gold particles. The warm key enters from the top-inline-start.
 */
export const Backdrop: React.FC<BackdropProps> = ({ palette, progress }) => {
  return (
    <AbsoluteFill
      style={{
        background: backdropGradient(palette),
        overflow: "hidden",
      }}
    >
      <div
        style={{
          position: "absolute",
          insetInlineEnd: -260,
          top: -120,
          width: 900,
          height: 1700,
          background: `radial-gradient(48% 42% at 62% 34%, ${palette.sage} 0%, rgba(236, 234, 226, 0.42) 52%, rgba(236, 234, 226, 0) 78%)`,
          opacity: 0.9,
          transform: `translateY(${progress * -60}px)`,
          willChange: "transform",
        }}
      />
      <div
        style={{
          position: "absolute",
          insetInlineStart: -300,
          bottom: -360,
          width: 900,
          height: 1100,
          background:
            "radial-gradient(46% 46% at 50% 52%, rgba(198, 155, 79, 0.16) 0%, rgba(198, 155, 79, 0) 72%)",
          transform: `translateY(${progress * 40}px)`,
        }}
      />
      <div
        style={{
          position: "absolute",
          inset: 0,
          background:
            "radial-gradient(60% 40% at 82% 0%, rgba(255, 250, 235, 0.85) 0%, rgba(255, 250, 235, 0) 70%)",
        }}
      />
      <div
        style={{
          position: "absolute",
          inset: 0,
          backgroundImage:
            "radial-gradient(rgba(43, 33, 24, 0.05) 0.6px, transparent 0.7px)",
          backgroundSize: "7px 7px",
          opacity: 0.35,
        }}
      />
      <ParticleField count={10} opacity={0.18} />
      <div
        style={{
          position: "absolute",
          inset: 0,
          background:
            "radial-gradient(ellipse at center, transparent 50%, rgba(43, 33, 24, 0.10) 100%)",
        }}
      />
      <div
        aria-hidden="true"
        style={{
          position: "absolute",
          inset: 44,
          border: "1px solid rgba(198, 155, 79, 0.24)",
          borderRadius: 6,
        }}
      />
      <div
        aria-hidden="true"
        style={{
          position: "absolute",
          inset: 52,
          border: "1px solid rgba(198, 155, 79, 0.10)",
          borderRadius: 4,
        }}
      />
    </AbsoluteFill>
  );
};
