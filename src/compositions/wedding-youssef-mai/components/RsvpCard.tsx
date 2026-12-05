import React from "react";
import type { WeddingPalette } from "../schema";
import { GOLD_GRADIENT, RADIUS, SHADOW } from "../styles";
import { ArabicText } from "./ArabicText";

export interface RsvpCardProps {
  readonly palette: WeddingPalette;
  readonly label: string;
  readonly hint: string;
  readonly progress: number;
}

/** Cream RSVP card with a gold check seal; the bloom is on the ring, never the text. */
export const RsvpCard: React.FC<RsvpCardProps> = ({
  palette,
  label,
  hint,
  progress,
}) => {
  return (
    <div
      style={{
        position: "relative",
        width: 760,
        opacity: progress,
        transform: `translateY(${(1 - progress) * 24}px)`,
      }}
    >
      <div
        aria-hidden="true"
        style={{
          position: "absolute",
          inset: -18,
          borderRadius: 40,
          border: `1px solid rgba(198, 155, 79, ${0.18 * progress})`,
          transform: `scale(${0.96 + progress * 0.04})`,
        }}
      />
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          gap: 24,
          paddingBlock: 28,
          paddingInline: 36,
          borderRadius: RADIUS.card,
          background: palette.cream,
          border: "1px solid rgba(198, 155, 79, 0.35)",
          boxShadow: SHADOW.card,
        }}
      >
        <div
          style={{
            width: 56,
            height: 56,
            borderRadius: "50%",
            background: GOLD_GRADIENT,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            color: palette.ivory,
            flexShrink: 0,
          }}
        >
          <svg
            aria-hidden="true"
            width="26"
            height="26"
            viewBox="0 0 24 24"
            fill="none"
          >
            <path
              d="M4 12.5 9.5 18 20 6.5"
              stroke="currentColor"
              strokeWidth={2.2}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </div>
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: 4,
            textAlign: "start",
          }}
        >
          <ArabicText
            variant="h2"
            color={palette.burgundy}
            style={{ fontSize: 40, lineHeight: 1.25 }}
          >
            {label}
          </ArabicText>
          <ArabicText
            variant="caption"
            color={palette.espresso}
            style={{ opacity: 0.75, maxWidth: 520 }}
          >
            {hint}
          </ArabicText>
        </div>
      </div>
    </div>
  );
};
