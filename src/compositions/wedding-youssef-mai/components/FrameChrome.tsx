import React from "react";
import { interpolate } from "remotion";
import { EASING } from "../lib/springs";
import type { WeddingPalette } from "../schema";
import { FONT_FAMILY, SAFE } from "../styles";

export interface FrameChromeProps {
  readonly palette: WeddingPalette;
  readonly progress: number;
  readonly dateLabel: string;
  readonly openingLine: string;
}

const BEAT_TICKS = [0, 0.2, 0.4, 0.6, 0.8, 1] as const;

/** Persistent editorial chrome: a quiet top rule and a five-beat progress rail. */
export const FrameChrome: React.FC<FrameChromeProps> = ({
  palette,
  progress,
  dateLabel,
  openingLine,
}) => {
  const reveal = interpolate(progress, [0, 0.08], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: EASING.settle,
  });

  return (
    <>
      <div
        style={{
          position: "absolute",
          top: 86,
          insetInlineStart: SAFE.outer,
          insetInlineEnd: SAFE.outer,
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          opacity: reveal,
          color: palette.espresso,
          fontFamily: FONT_FAMILY.label,
          fontSize: 22,
          letterSpacing: 0,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <span
            aria-hidden="true"
            style={{
              width: 7,
              height: 7,
              background: palette.gold,
              transform: "rotate(45deg)",
              display: "inline-block",
            }}
          />
          <span>{openingLine}</span>
        </div>
        <span style={{ opacity: 0.72 }}>{dateLabel}</span>
      </div>
      <div
        style={{
          position: "absolute",
          top: 1652,
          insetInlineStart: SAFE.outer,
          insetInlineEnd: SAFE.outer,
          height: 18,
          opacity: reveal,
        }}
      >
        <div
          style={{
            position: "absolute",
            insetInlineStart: 0,
            insetInlineEnd: 0,
            top: 8,
            height: 1,
            background: "rgba(198, 155, 79, 0.28)",
          }}
        />
        {BEAT_TICKS.map((tick) => (
          <span
            key={tick}
            aria-hidden="true"
            style={{
              position: "absolute",
              insetInlineStart: `${tick * 100}%`,
              top: 5,
              width: 7,
              height: 7,
              marginInlineStart: -3.5,
              transform: "rotate(45deg)",
              background:
                tick <= progress + 0.001
                  ? palette.gold
                  : "rgba(198, 155, 79, 0.22)",
            }}
          />
        ))}
        <span
          aria-hidden="true"
          style={{
            position: "absolute",
            insetInlineStart: `${progress * 100}%`,
            top: 4,
            width: 9,
            height: 9,
            marginInlineStart: -4.5,
            borderRadius: "50%",
            background: palette.burgundy,
            boxShadow: "0 0 0 3px rgba(198, 155, 79, 0.20)",
          }}
        />
      </div>
    </>
  );
};
