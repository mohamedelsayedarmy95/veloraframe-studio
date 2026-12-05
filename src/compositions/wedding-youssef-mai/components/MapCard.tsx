import React from "react";
import { spring, useCurrentFrame, useVideoConfig } from "remotion";
import { SPRING } from "../lib/springs";
import type { WeddingPalette } from "../schema";
import { FONT_FAMILY, RADIUS } from "../styles";
import { ArabicText } from "./ArabicText";
import { PinIcon } from "./Ornament";

export interface MapCardProps {
  readonly palette: WeddingPalette;
  readonly venueName: string;
  readonly caption: string;
  readonly actionLabel: string;
}

/** Stylized neighborhood map: blocks, roads, a drawing route, and a settling pin. */
export const MapCard: React.FC<MapCardProps> = ({
  palette,
  venueName,
  caption,
  actionLabel,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const route = spring({
    frame: Math.max(0, frame - 24),
    fps,
    config: SPRING.settle,
    durationInFrames: 64,
  });
  const pin = spring({
    frame: Math.max(0, frame - 68),
    fps,
    config: SPRING.settle,
    durationInFrames: 40,
  });
  const pulse = (Math.sin((frame / fps) * Math.PI * 2 * 0.35) + 1) / 2;
  const pinY = 300 - (1 - pin) * 28;

  return (
    <div
      style={{
        position: "relative",
        width: "100%",
        height: "100%",
        borderRadius: RADIUS.card,
        overflow: "hidden",
        background: palette.cream,
        border: "1px solid rgba(198, 155, 79, 0.25)",
      }}
    >
      <svg
        viewBox="0 0 320 520"
        preserveAspectRatio="xMidYMid slice"
        style={{ position: "absolute", inset: 0, width: "100%", height: "100%" }}
        aria-hidden="true"
      >
        <rect width="320" height="520" fill={palette.cream} />
        <rect
          x="184"
          y="58"
          width="118"
          height="148"
          rx="26"
          fill="rgba(236, 234, 226, 0.95)"
        />
        <circle cx="214" cy="100" r="12" fill="rgba(198, 155, 79, 0.18)" />
        <circle cx="252" cy="132" r="16" fill="rgba(198, 155, 79, 0.14)" />
        <circle cx="222" cy="160" r="10" fill="rgba(198, 155, 79, 0.18)" />
        <rect
          x="22"
          y="62"
          width="86"
          height="58"
          rx="9"
          fill="rgba(236, 234, 226, 0.75)"
        />
        <rect
          x="22"
          y="236"
          width="70"
          height="86"
          rx="9"
          fill="rgba(236, 234, 226, 0.75)"
        />
        <rect
          x="224"
          y="268"
          width="76"
          height="62"
          rx="9"
          fill="rgba(236, 234, 226, 0.75)"
        />
        <rect
          x="214"
          y="392"
          width="86"
          height="70"
          rx="9"
          fill="rgba(236, 234, 226, 0.75)"
        />
        <rect
          x="36"
          y="386"
          width="74"
          height="52"
          rx="9"
          fill="rgba(236, 234, 226, 0.55)"
        />
        <path
          d="M-20 176 C60 164 112 194 180 182 C240 172 286 152 340 168"
          stroke={palette.sage}
          strokeWidth={18}
          fill="none"
          strokeLinecap="round"
        />
        <path
          d="M112 -20 C124 72 92 148 112 238 C130 320 142 430 122 540"
          stroke={palette.sage}
          strokeWidth={15}
          fill="none"
          strokeLinecap="round"
        />
        <path
          d="M-20 430 C72 394 118 348 180 314 C242 280 290 262 340 246"
          stroke={palette.sage}
          strokeWidth={12}
          fill="none"
          strokeLinecap="round"
        />
        <path
          d="M-20 276 C46 268 72 248 112 238"
          stroke="rgba(236, 234, 226, 0.95)"
          strokeWidth={5}
          fill="none"
          strokeLinecap="round"
        />
        <path
          d="M180 182 C196 222 186 260 180 314"
          stroke="rgba(236, 234, 226, 0.95)"
          strokeWidth={5}
          fill="none"
          strokeLinecap="round"
        />
        <path
          d="M40 480 C70 420 96 390 130 350 C150 328 150 318 160 300"
          stroke={palette.burgundy}
          strokeWidth={3}
          fill="none"
          strokeLinecap="round"
          pathLength={1}
          strokeDasharray="1"
          strokeDashoffset={1 - route}
        />
        <circle cx="40" cy="480" r="4" fill={palette.gold} opacity={route} />
        <g transform={`translate(160 ${pinY})`} opacity={pin}>
          <circle
            cx="0"
            cy="0"
            r={22 + pulse * 10}
            fill="none"
            stroke={palette.gold}
            strokeWidth={1.5}
            opacity={0.35 * (1 - pulse)}
          />
          <path
            d="M0 18 C-12 4 -16 -4 -16 -12 A16 16 0 1 1 16 -12 C16 -4 12 4 0 18 Z"
            fill={palette.gold}
          />
          <circle cx="0" cy="-12" r="6" fill={palette.cream} />
        </g>
      </svg>
      <div
        style={{
          position: "absolute",
          insetInlineStart: 0,
          insetInlineEnd: 0,
          top: "40%",
          textAlign: "center",
        }}
      >
        <ArabicText
          variant="caption"
          color={palette.burgundy}
          align="center"
          style={{
            fontFamily: FONT_FAMILY.body,
            fontSize: 18,
            lineHeight: 1.3,
            background: "rgba(250, 247, 242, 0.88)",
            display: "inline-block",
            paddingInline: 8,
            paddingBlock: 3,
            borderRadius: 6,
          }}
        >
          {venueName}
        </ArabicText>
      </div>
      <div
        style={{
          position: "absolute",
          insetInlineStart: 0,
          insetInlineEnd: 0,
          bottom: 18,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          gap: 10,
        }}
      >
        <ArabicText
          variant="micro"
          color={palette.espresso}
          align="center"
          style={{ opacity: 0.7, fontSize: 16 }}
        >
          {caption}
        </ArabicText>
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 6,
            paddingInline: 12,
            paddingBlock: 7,
            borderRadius: RADIUS.pill,
            background: palette.espresso,
            color: palette.ivory,
            fontFamily: FONT_FAMILY.label,
            fontSize: 14,
          }}
        >
          <PinIcon color={palette.gold} size={14} />
          <span>{actionLabel}</span>
        </div>
      </div>
    </div>
  );
};
