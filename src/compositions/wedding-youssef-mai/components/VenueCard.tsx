import React from "react";
import { spring, useCurrentFrame, useVideoConfig } from "remotion";
import { sceneProgress } from "../lib/scroll";
import { SPRING } from "../lib/springs";
import type { WeddingSceneProps } from "../schema";
import {
  MOTION,
  RADIUS,
  SAFE,
  SHADOW,
} from "../styles";
import { ArabicText } from "./ArabicText";
import { Diamond, PinIcon } from "./Ornament";
import { PhoneFrame } from "./PhoneFrame";
import { MapCard } from "./MapCard";
import { SafePhoto } from "./SafePhoto";
import { SceneShell } from "./SceneShell";

/**
 * The source art is a full invitation card; the full-bleed gallery crop is anchored to
 * the bottom so the children fill the frame and the printed 2027 date stays outside.
 */
const PHOTO_CROP_SCALE = 1.13;

/**
 * Beat 4 — Venue & Directions (9 s).
 * Enter 0–70: gallery photo opens, venue panel slides 16 px from inline-start,
 *              phone rises 16 px and settles from −4° to −2°.
 * Hold 70–540: map route draws, pin lands at 68–108, timing rows stagger.
 * Exit 540–570: shell fades and lifts 32 px.
 * Offscreen: sequence unmounts at 1440.
 */
export const VenueCard: React.FC<WeddingSceneProps> = (props) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const photoIn = spring({
    frame,
    fps,
    config: SPRING.enter,
    durationInFrames: 56,
  });
  const panelIn = spring({
    frame: Math.max(0, frame - 18),
    fps,
    config: SPRING.enter,
    durationInFrames: 52,
  });
  const phoneIn = spring({
    frame: Math.max(0, frame - 10),
    fps,
    config: SPRING.enter,
    durationInFrames: 60,
  });
  const progress = sceneProgress(frame, 0, props.sceneDurationInFrames);
  const photoScale = 1.02 + 0.06 * progress;
  const photoDrift = -MOTION.photoDrift * progress;
  const timings = props.schedule.slice(0, 2);
  const timingIn = timings.map((_, index) =>
    spring({
      frame: Math.max(0, frame - 90 - index * 16),
      fps,
      config: SPRING.enter,
      durationInFrames: 40,
    }),
  );

  return (
    <SceneShell
      exitStart={props.sceneDurationInFrames - props.sceneOverlapInFrames}
      exitFrames={props.sceneOverlapInFrames}
    >
      <div
        style={{
          position: "absolute",
          top: 0,
          insetInlineStart: 0,
          insetInlineEnd: 0,
          height: 1120,
          overflow: "hidden",
          opacity: photoIn,
        }}
      >
        <SafePhoto
          source={props.couplePhotoSecondary}
          alt="صورة ثانية ليوسف ومي"
          imageStyle={{
            objectPosition: "50% 100%",
            transform: `scale(${PHOTO_CROP_SCALE * photoScale}) translateY(${photoDrift}px)`,
            transformOrigin: "50% 100%",
            willChange: "transform",
          }}
        />
        <div
          style={{
            position: "absolute",
            inset: 0,
            background: `linear-gradient(180deg, rgba(247, 244, 238, 0.92) 0%, rgba(247, 244, 238, 0.52) 5%, rgba(247, 244, 238, 0.04) 13%, rgba(247, 244, 238, 0.06) 42%, ${props.palette.ivory} 92%, ${props.palette.ivory} 100%)`,
          }}
        />
      </div>
      <div
        style={{
          position: "absolute",
          top: 780,
          insetInlineStart: SAFE.outer,
          width: 470,
          padding: 36,
          borderRadius: RADIUS.card,
          background: "rgba(250, 247, 242, 0.94)",
          border: "1px solid rgba(198, 155, 79, 0.24)",
          borderInlineStart: `3px solid ${props.palette.gold}`,
          boxShadow: SHADOW.card,
          opacity: panelIn,
          transform: `translateX(${(1 - panelIn) * 16}px)`,
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 10,
            marginBottom: 14,
          }}
        >
          <Diamond size={6} color={props.palette.gold} />
          <ArabicText
            variant="caption"
            color={props.palette.espresso}
            style={{ fontSize: 24 }}
          >
            {props.venueKicker}
          </ArabicText>
        </div>
        <ArabicText
          variant="h2"
          color={props.palette.burgundy}
          style={{ fontSize: 52, lineHeight: 1.35 }}
        >
          {props.venueFullLabel}
        </ArabicText>
        <ArabicText
          variant="caption"
          color={props.palette.espresso}
          style={{ fontSize: 28, marginTop: 6, opacity: 0.72 }}
        >
          {props.venueCity}
        </ArabicText>
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 10,
            marginTop: 22,
            marginBottom: 8,
          }}
        >
          <PinIcon color={props.palette.gold} size={24} />
          <ArabicText
            variant="caption"
            color={props.palette.espresso}
            style={{ fontSize: 24, lineHeight: 1.4 }}
          >
            {props.directionsLabel}
          </ArabicText>
        </div>
        {timings.map((item, index) => (
          <div
            key={`${item.label}-${index}`}
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 16,
              borderTop: "1px solid rgba(198, 155, 79, 0.22)",
              paddingBlock: 14,
              opacity: timingIn[index],
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <span
                aria-hidden="true"
                style={{
                  width: 6,
                  height: 6,
                  borderRadius: "50%",
                  background: props.palette.gold,
                }}
              />
              <ArabicText
                variant="caption"
                color={props.palette.espresso}
                style={{ fontSize: 24 }}
              >
                {item.label}
              </ArabicText>
            </div>
            <ArabicText
              variant="caption"
              color={props.palette.espresso}
              style={{ fontSize: 22, opacity: 0.72 }}
            >
              {item.time}
            </ArabicText>
          </div>
        ))}
      </div>
      <div
        style={{
          position: "absolute",
          top: 690,
          insetInlineEnd: 96,
          opacity: phoneIn,
          transform: `translateY(${(1 - phoneIn) * 16}px) rotate(${-4 + phoneIn * 2}deg)`,
        }}
      >
        <PhoneFrame palette={props.palette}>
          <MapCard
            palette={props.palette}
            venueName={props.venueName}
            caption={props.mapCaption}
            actionLabel={props.mapActionLabel}
          />
        </PhoneFrame>
      </div>
    </SceneShell>
  );
};
