import React from "react";
import { spring, useCurrentFrame, useVideoConfig } from "remotion";
import { breathing, SPRING } from "../lib/springs";
import type { WeddingSceneProps } from "../schema";
import { ArabicText } from "./ArabicText";
import { Diamond, GoldRule } from "./Ornament";
import { RsvpCard } from "./RsvpCard";
import { SceneShell } from "./SceneShell";

/**
 * Beat 5 — Schedule & Closing (8 s at the 32 s default).
 * Enter 0–44: title; 30–130: timeline fills; 60+: rows stagger.
 * Hold: gift note, RSVP and closing enter at closingStart − 180 / − 90 / 0.
 * closingStart = max(240, sceneDuration − 220), leaving a ~2.8 s composed hold.
 * No exit: the last frame is a composed hold, never a fade to black.
 */
export const ScheduleTimeline: React.FC<WeddingSceneProps> = (props) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const closingStart = Math.max(240, props.sceneDurationInFrames - 220);
  const rsvpStart = Math.max(150, closingStart - 90);
  const giftStart = Math.max(90, closingStart - 180);

  const titleIn = spring({
    frame,
    fps,
    config: SPRING.enter,
    durationInFrames: 44,
  });
  const lineIn = spring({
    frame: Math.max(0, frame - 30),
    fps,
    config: SPRING.settle,
    durationInFrames: 100,
  });
  const giftIn = spring({
    frame: Math.max(0, frame - giftStart),
    fps,
    config: SPRING.enter,
    durationInFrames: 44,
  });
  const rsvpIn = spring({
    frame: Math.max(0, frame - rsvpStart),
    fps,
    config: SPRING.enter,
    durationInFrames: 48,
  });
  const closingIn = spring({
    frame: Math.max(0, frame - closingStart),
    fps,
    config: SPRING.enter,
    durationInFrames: 48,
  });
  const itemIn = props.schedule.map((_, index) =>
    spring({
      frame: Math.max(0, frame - 60 - index * 22),
      fps,
      config: SPRING.enter,
      durationInFrames: 40,
    }),
  );
  const timelineHeight = props.schedule.length * 120;
  const railHeight = Math.max(0, (props.schedule.length - 1) * 120 + 28);

  return (
    <SceneShell>
      <div
        style={{
          position: "absolute",
          top: 230,
          insetInlineStart: 0,
          insetInlineEnd: 0,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          gap: 12,
          opacity: titleIn,
        }}
      >
        <Diamond size={8} color={props.palette.gold} />
        <ArabicText
          variant="h1"
          color={props.palette.burgundy}
          align="center"
          style={{ fontSize: 72 }}
        >
          {props.scheduleTitle}
        </ArabicText>
        <GoldRule width={280} color={props.palette.gold} opacity={0.6} />
      </div>
      <div
        style={{
          position: "absolute",
          top: 390,
          insetInlineStart: 160,
          insetInlineEnd: 160,
          height: timelineHeight,
        }}
      >
        <div
          aria-hidden="true"
          style={{
            position: "absolute",
            insetInlineStart: 10,
            top: 0,
            height: railHeight,
            width: 1,
            background: "rgba(198, 155, 79, 0.22)",
          }}
        />
        <div
          aria-hidden="true"
          style={{
            position: "absolute",
            insetInlineStart: 10,
            top: 0,
            width: 1,
            height: `${lineIn * 100}%`,
            maxHeight: railHeight,
            background: `linear-gradient(180deg, ${props.palette.gold} 0%, ${props.palette.burgundy} 100%)`,
          }}
        />
        {props.schedule.map((item, index) => (
          <div
            key={`${item.label}-${index}`}
            style={{
              position: "relative",
              minHeight: 120,
              paddingInlineStart: 52,
              paddingBlock: 12,
              opacity: itemIn[index],
            }}
          >
            <span
              aria-hidden="true"
              style={{
                position: "absolute",
                insetInlineStart: 3,
                top: 28,
                width: 15,
                height: 15,
                borderRadius: "50%",
                background: `linear-gradient(135deg, #D9B66F 0%, #C69B4F 48%, #A97C34 100%)`,
                border: `3px solid ${props.palette.ivory}`,
                transform: `scale(${itemIn[index]})`,
              }}
            />
            <ArabicText
              variant="caption"
              color={props.palette.espresso}
              style={{ fontSize: 26, lineHeight: 1.3, opacity: 0.65 }}
            >
              {item.time}
            </ArabicText>
            <ArabicText
              variant="body"
              color={props.palette.espresso}
              style={{ fontSize: 36, lineHeight: 1.3 }}
            >
              {item.label}
            </ArabicText>
          </div>
        ))}
      </div>
      <div
        style={{
          position: "absolute",
          top: 960,
          insetInlineStart: 180,
          insetInlineEnd: 180,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          gap: 14,
          opacity: giftIn,
        }}
      >
        <GoldRule width={240} color={props.palette.gold} opacity={0.55} />
        <ArabicText
          variant="h2"
          color={props.palette.burgundy}
          align="center"
          style={{ fontSize: 42, lineHeight: 1.4, maxWidth: 720 }}
        >
          {props.giftMessage}
        </ArabicText>
      </div>
      <div
        style={{
          position: "absolute",
          top: 1150,
          insetInlineStart: 0,
          insetInlineEnd: 0,
          display: "flex",
          justifyContent: "center",
        }}
      >
        <RsvpCard
          palette={props.palette}
          label={props.rsvpLabel}
          hint={props.rsvpHint}
          progress={rsvpIn}
        />
      </div>
      <div
        style={{
          position: "absolute",
          top: 1420,
          insetInlineStart: 80,
          insetInlineEnd: 80,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          gap: 14,
          opacity: closingIn,
        }}
      >
        <div style={{ transform: `translateY(${breathing(frame, fps, 1)}px)` }}>
          <GoldRule width={260} color={props.palette.gold} opacity={0.7} />
        </div>
        <ArabicText
          variant="display"
          color={props.palette.burgundy}
          align="center"
          style={{ fontSize: 84, lineHeight: 1.25, maxWidth: 920 }}
        >
          {props.closingMessage}
        </ArabicText>
      </div>
    </SceneShell>
  );
};
