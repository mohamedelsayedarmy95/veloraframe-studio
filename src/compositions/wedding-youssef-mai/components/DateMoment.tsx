import React from "react";
import { spring, useCurrentFrame, useVideoConfig } from "remotion";
import { splitArabicDate, toArabicIndicDigits } from "../lib/dateLabel";
import { WEDDING_SEED } from "../lib/seededRandom";
import { SPRING } from "../lib/springs";
import type { WeddingSceneProps } from "../schema";
import { ArabicText } from "./ArabicText";
import { LatinNumeral } from "./LatinNumeral";
import { Diamond, GoldRule } from "./Ornament";
import { ParticleField } from "./ParticleField";
import { SceneShell } from "./SceneShell";

const WELCOME_INSET = 150;

/**
 * Beat 3 — Date & Welcome (6 s).
 * Enter 0–46: kicker fades; the date lockup rises through the scene shell.
 * Hold 46–360: gold rule draws to 300 px; welcome copy holds; particles drift.
 * Exit 360–390: shell fades and lifts 32 px.
 * Offscreen: sequence unmounts at 900.
 */
export const DateMoment: React.FC<WeddingSceneProps> = (props) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const kickerIn = spring({
    frame,
    fps,
    config: SPRING.enter,
    durationInFrames: 44,
  });
  const dateIn = spring({
    frame: Math.max(0, frame - 10),
    fps,
    config: SPRING.enter,
    durationInFrames: 52,
  });
  const ruleIn = spring({
    frame: Math.max(0, frame - 20),
    fps,
    config: SPRING.settle,
    durationInFrames: 56,
  });
  const welcomeIn = spring({
    frame: Math.max(0, frame - 30),
    fps,
    config: SPRING.enter,
    durationInFrames: 56,
  });

  const date = splitArabicDate(props.weddingDateArabic);
  const arabicYear = toArabicIndicDigits(props.weddingDateISO.slice(0, 4));

  return (
    <SceneShell
      exitStart={props.sceneDurationInFrames - props.sceneOverlapInFrames}
      exitFrames={props.sceneOverlapInFrames}
    >
      <ParticleField
        count={12}
        seed={WEDDING_SEED + 31}
        opacity={0.28}
      />
      <div
        aria-hidden="true"
        style={{
          position: "absolute",
          top: 330,
          insetInlineStart: 0,
          insetInlineEnd: 0,
          marginInline: "auto",
          width: 720,
          height: 720,
          borderRadius: "50%",
          border: "1px solid rgba(198, 155, 79, 0.18)",
        }}
      />
      <div
        style={{
          position: "absolute",
          top: 260,
          insetInlineStart: 0,
          insetInlineEnd: 0,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          gap: 16,
          opacity: kickerIn,
        }}
      >
        <Diamond size={7} color={props.palette.gold} />
        <ArabicText
          variant="caption"
          color={props.palette.espresso}
          align="center"
          style={{ fontSize: 28 }}
        >
          {props.dateKicker}
        </ArabicText>
        <Diamond size={7} color={props.palette.gold} />
      </div>
      <div
        style={{
          position: "absolute",
          top: 400,
          insetInlineStart: 0,
          insetInlineEnd: 0,
          display: "flex",
          justifyContent: "center",
          opacity: dateIn,
        }}
      >
        {date.isSplit ? (
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              gap: 28,
            }}
          >
            <LatinNumeral
              style={{
                fontSize: 240,
                lineHeight: 0.85,
                color: props.palette.burgundy,
              }}
            >
              {date.day}
            </LatinNumeral>
            <span
              aria-hidden="true"
              style={{
                width: 1,
                height: 220,
                background: `linear-gradient(180deg, transparent 0%, ${props.palette.gold} 50%, transparent 100%)`,
              }}
            />
            <div
              style={{
                display: "flex",
                flexDirection: "column",
                alignItems: "flex-start",
              }}
            >
              <ArabicText
                variant="h1"
                color={props.palette.burgundy}
                style={{ fontSize: 92, lineHeight: 1.1 }}
              >
                {date.month}
              </ArabicText>
              <LatinNumeral
                style={{
                  fontSize: 72,
                  lineHeight: 1.1,
                  color: props.palette.espresso,
                  marginTop: 4,
                }}
              >
                {date.year}
              </LatinNumeral>
            </div>
          </div>
        ) : (
          <ArabicText
            variant="display"
            color={props.palette.burgundy}
            align="center"
            style={{ fontSize: 120, maxWidth: 900 }}
          >
            {date.month}
          </ArabicText>
        )}
      </div>
      <div
        style={{
          position: "absolute",
          top: 720,
          insetInlineStart: 0,
          insetInlineEnd: 0,
          display: "flex",
          justifyContent: "center",
          opacity: ruleIn,
          transform: `scaleX(${ruleIn})`,
        }}
      >
        <GoldRule width={300} color={props.palette.gold} opacity={0.65} />
      </div>
      <div
        style={{
          position: "absolute",
          top: 780,
          insetInlineStart: WELCOME_INSET,
          insetInlineEnd: WELCOME_INSET,
          display: "flex",
          justifyContent: "center",
          opacity: welcomeIn,
        }}
      >
        <ArabicText
          variant="body"
          color={props.palette.espresso}
          align="center"
          style={{ fontSize: 36, lineHeight: 1.75, maxWidth: 780 }}
        >
          {props.welcomeMessage}
        </ArabicText>
      </div>
      <div
        aria-hidden="true"
        style={{
          position: "absolute",
          top: 1120,
          insetInlineStart: 0,
          insetInlineEnd: 0,
          opacity: 0.05,
        }}
      >
        <ArabicText
          variant="display"
          color={props.palette.burgundy}
          align="center"
          style={{ fontSize: 320, lineHeight: 1 }}
        >
          {arabicYear}
        </ArabicText>
      </div>
    </SceneShell>
  );
};
