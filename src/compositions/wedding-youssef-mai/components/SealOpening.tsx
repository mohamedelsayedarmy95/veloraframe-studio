import React from "react";
import { spring, useCurrentFrame, useVideoConfig } from "remotion";
import { toArabicIndicDigits } from "../lib/dateLabel";
import { breathing, SPRING } from "../lib/springs";
import type { WeddingSceneProps } from "../schema";
import { SAFE } from "../styles";
import { ArabicText } from "./ArabicText";
import { CoupleName } from "./CoupleName";
import { Diamond, Filigree } from "./Ornament";
import { SceneShell } from "./SceneShell";

const SEAL_TICKS = Array.from({ length: 24 }, (_, index) => {
  const angle = (index / 24) * Math.PI * 2;
  return {
    x1: 210 + Math.cos(angle) * 176,
    y1: 210 + Math.sin(angle) * 176,
    x2: 210 + Math.cos(angle) * 186,
    y2: 210 + Math.sin(angle) * 186,
  };
});

/**
 * Beat 1 — Seal (3 s).
 * Enter 0–90: outer ring draws, inner ring follows, monogram settles.
 * Hold 90–150: filigree and opening copy breathe by ≤1 px.
 * Exit 150–180: scene shell fades and lifts 32 px.
 * Offscreen: sequence unmounts at 180.
 */
export const SealOpening: React.FC<WeddingSceneProps> = (props) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const draw = spring({
    frame,
    fps,
    config: SPRING.settle,
    durationInFrames: 90,
  });
  const innerDraw = spring({
    frame: Math.max(0, frame - 14),
    fps,
    config: SPRING.settle,
    durationInFrames: 76,
  });
  const monogramIn = spring({
    frame: Math.max(0, frame - 30),
    fps,
    config: SPRING.enter,
    durationInFrames: 54,
  });
  const filigreeIn = spring({
    frame: Math.max(0, frame - 54),
    fps,
    config: SPRING.settle,
    durationInFrames: 60,
  });
  const copyIn = spring({
    frame: Math.max(0, frame - 64),
    fps,
    config: SPRING.enter,
    durationInFrames: 50,
  });

  const breathe = breathing(frame, fps);
  const initials = `${props.groomName.trim().charAt(0)}\u2009&\u2009${props.brideName
    .trim()
    .charAt(0)}`;
  const year = toArabicIndicDigits(props.weddingDateISO.slice(0, 4));

  return (
    <SceneShell
      exitStart={props.sceneDurationInFrames - props.sceneOverlapInFrames}
      exitFrames={props.sceneOverlapInFrames}
    >
      <div
        style={{
          position: "absolute",
          top: 470,
          insetInlineStart: 0,
          insetInlineEnd: 0,
          display: "flex",
          justifyContent: "center",
        }}
      >
        <div
          style={{
            position: "relative",
            width: 420,
            height: 420,
            transform: `translateY(${breathe * 0.5}px)`,
          }}
        >
          <svg
            aria-hidden="true"
            width={420}
            height={420}
            viewBox="0 0 420 420"
            fill="none"
          >
            <circle
              cx={210}
              cy={210}
              r={196}
              stroke={props.palette.gold}
              strokeWidth={1.5}
              pathLength={1}
              strokeDasharray="1"
              strokeDashoffset={1 - draw}
            />
            <circle
              cx={210}
              cy={210}
              r={168}
              stroke={props.palette.burgundy}
              strokeWidth={0.8}
              opacity={0.7}
              pathLength={1}
              strokeDasharray="1"
              strokeDashoffset={1 - innerDraw}
            />
            {SEAL_TICKS.map((tick, index) => (
              <line
                key={index}
                x1={tick.x1}
                y1={tick.y1}
                x2={tick.x2}
                y2={tick.y2}
                stroke={props.palette.gold}
                strokeWidth={1.2}
                opacity={draw * 0.7}
              />
            ))}
            <path
              d="M210 14 L218 26 L210 38 L202 26 Z"
              fill={props.palette.gold}
              opacity={draw}
            />
            <path
              d="M210 382 L218 394 L210 406 L202 394 Z"
              fill={props.palette.gold}
              opacity={draw}
            />
          </svg>
          <div
            style={{
              position: "absolute",
              inset: 0,
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
              opacity: monogramIn,
              transform: `translateY(${(1 - monogramIn) * 12}px)`,
            }}
          >
            <CoupleName
              displayName={initials}
              color={props.palette.burgundy}
              ampersandColor={props.palette.espresso}
              style={{ fontSize: 104, lineHeight: 1 }}
            />
            <ArabicText
              variant="micro"
              color={props.palette.gold}
              align="center"
              style={{ fontSize: 22, marginTop: 8 }}
            >
              {year}
            </ArabicText>
          </div>
        </div>
      </div>
      <div
        style={{
          position: "absolute",
          top: 930,
          insetInlineStart: 0,
          insetInlineEnd: 0,
          display: "flex",
          justifyContent: "center",
          opacity: filigreeIn,
        }}
      >
        <Filigree draw={filigreeIn} color={props.palette.gold} width={520} />
      </div>
      <div
        style={{
          position: "absolute",
          top: 1100,
          insetInlineStart: SAFE.outer,
          insetInlineEnd: SAFE.outer,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          gap: 18,
          opacity: copyIn,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
          <Diamond size={7} color={props.palette.gold} />
          <ArabicText
            variant="caption"
            color={props.palette.espresso}
            align="center"
            style={{ fontSize: 28 }}
          >
            {props.openingLine}
          </ArabicText>
          <Diamond size={7} color={props.palette.gold} />
        </div>
        <CoupleName
          displayName={props.coupleDisplayName}
          color={props.palette.burgundy}
          ampersandColor={props.palette.espresso}
          variant="h1"
          style={{ fontSize: 84 }}
        />
        <ArabicText
          variant="body"
          color={props.palette.espresso}
          align="center"
          style={{ fontSize: 30, opacity: 0.8 }}
        >
          {props.weddingDateArabic}
        </ArabicText>
      </div>
    </SceneShell>
  );
};
