import React from "react";
import { spring, useCurrentFrame, useVideoConfig } from "remotion";
import { splitArabicDate } from "../lib/dateLabel";
import { sceneProgress } from "../lib/scroll";
import { breathing, SPRING } from "../lib/springs";
import type { WeddingSceneProps } from "../schema";
import { MOTION, SAFE } from "../styles";
import { ArchPhoto } from "./ArchPhoto";
import { ArabicText } from "./ArabicText";
import { CoupleName } from "./CoupleName";
import { LatinNumeral } from "./LatinNumeral";
import { GoldRule } from "./Ornament";
import { SceneShell } from "./SceneShell";

/**
 * The source art is a full invitation card; the arch frames the children only, so the
 * card's printed names and 2027 date never compete with the authored 2026 invitation.
 */
const PHOTO_CROP_SCALE = 1.7;

/**
 * Beat 2 — Couple Hero (6 s).
 * Enter 0–54: arch photo settles from 1.00 → 1.06 scale; copy fades in.
 * Hold 54–360: Ken Burns continues at ≤0.02 scale/frame; names breathe ≤1 px.
 * Exit 360–390: shell lifts 32 px while the photo drifts the final 8 px.
 * Offscreen: sequence unmounts at 540.
 */
export const CoupleHero: React.FC<WeddingSceneProps> = (props) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const photoIn = spring({
    frame,
    fps,
    config: SPRING.enter,
    durationInFrames: 54,
  });
  const copyIn = spring({
    frame: Math.max(0, frame - 18),
    fps,
    config: SPRING.enter,
    durationInFrames: 54,
  });
  const progress = sceneProgress(frame, 0, props.sceneDurationInFrames);
  const scale = 1 + (MOTION.photoScale - 1) * progress;
  const drift = -MOTION.photoDrift * progress;
  const breathe = breathing(frame, fps);
  const date = splitArabicDate(props.weddingDateArabic);

  return (
    <SceneShell
      exitStart={props.sceneDurationInFrames - props.sceneOverlapInFrames}
      exitFrames={props.sceneOverlapInFrames}
    >
      <div
        aria-hidden="true"
        style={{
          position: "absolute",
          top: 120,
          insetInlineStart: 0,
          insetInlineEnd: 0,
          marginInline: "auto",
          width: 940,
          height: 940,
          borderRadius: "50%",
          background:
            "radial-gradient(circle, rgba(236, 234, 226, 0.90) 0%, rgba(236, 234, 226, 0) 68%)",
          transform: `translateY(${progress * -10}px)`,
        }}
      />
      <ArchPhoto
        source={props.couplePhotoPrimary}
        alt="يوسف ومي"
        width={720}
        height={920}
        style={{
          position: "absolute",
          top: 210,
          insetInlineStart: 0,
          insetInlineEnd: 0,
          marginInline: "auto",
          opacity: photoIn,
        }}
        imageStyle={{
          objectPosition: "50% 50%",
          transform: `scale(${PHOTO_CROP_SCALE * scale}) translateY(${drift + breathe * 0.5}px)`,
          transformOrigin: "50% 72%",
          willChange: "transform",
        }}
      />
      <div
        style={{
          position: "absolute",
          top: 1170,
          insetInlineStart: SAFE.outer,
          insetInlineEnd: SAFE.outer,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          gap: 14,
          opacity: copyIn,
        }}
      >
        <CoupleName
          displayName={props.coupleDisplayName}
          color={props.palette.burgundy}
          ampersandColor={props.palette.espresso}
          style={{ maxWidth: 920 }}
        />
        <GoldRule
          width={300}
          color={props.palette.gold}
          opacity={0.7}
          style={{ marginBlock: 4 }}
        />
        {date.isSplit ? (
          <div
            style={{
              display: "flex",
              alignItems: "baseline",
              justifyContent: "center",
              gap: 14,
            }}
          >
            <LatinNumeral
              style={{
                fontSize: 42,
                lineHeight: 1.2,
                color: props.palette.espresso,
              }}
            >
              {date.day}
            </LatinNumeral>
            <ArabicText
              variant="body"
              color={props.palette.espresso}
              align="center"
              style={{ fontSize: 42, lineHeight: 1.4 }}
            >
              {date.month}
            </ArabicText>
            <LatinNumeral
              style={{
                fontSize: 42,
                lineHeight: 1.2,
                color: props.palette.espresso,
              }}
            >
              {date.year}
            </LatinNumeral>
          </div>
        ) : (
          <ArabicText
            variant="body"
            color={props.palette.espresso}
            align="center"
            style={{ fontSize: 42 }}
          >
            {date.month}
          </ArabicText>
        )}
        <ArabicText
          variant="body"
          color={props.palette.espresso}
          align="center"
          style={{
            fontSize: 30,
            lineHeight: 1.6,
            maxWidth: 760,
            opacity: 0.82,
          }}
        >
          {props.heroInvitationLine}
        </ArabicText>
      </div>
    </SceneShell>
  );
};
