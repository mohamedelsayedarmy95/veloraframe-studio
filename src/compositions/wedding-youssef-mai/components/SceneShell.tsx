import React from "react";
import { interpolate, useCurrentFrame } from "remotion";
import { EASING } from "../lib/springs";
import { MOTION } from "../styles";

export interface SceneShellProps {
  readonly children: React.ReactNode;
  readonly enterFrames?: number;
  readonly exitStart?: number;
  readonly exitFrames?: number;
  readonly rise?: number;
  readonly shift?: number;
  readonly blur?: number;
}

/**
 * Four documented phases for every beat:
 * enter (0 → enterFrames), hold (enterFrames → exitStart), exit (exitStart →
 * exitStart + exitFrames), offscreen (after the sequence unmounts). The shell owns the
 * scene-level opacity, blur, and ≤32 px vertical displacement; children own local art
 * direction.
 */
export const SceneShell: React.FC<SceneShellProps> = ({
  children,
  enterFrames = 36,
  exitStart,
  exitFrames = 30,
  rise = MOTION.maxRise,
  shift = MOTION.maxSceneShift,
  blur = MOTION.maxBlur,
}) => {
  const frame = useCurrentFrame();

  const enter = interpolate(frame, [0, enterFrames], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: EASING.enter,
  });
  const exit =
    exitStart === undefined
      ? 1
      : interpolate(frame, [exitStart, exitStart + exitFrames], [1, 0], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
          easing: EASING.exit,
        });

  const opacity = enter * exit;
  const translateY = (1 - enter) * rise - (1 - exit) * shift;
  const blurPx = (1 - enter) * blur + (1 - exit) * blur;

  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        opacity,
        transform: `translateY(${translateY}px)`,
        filter: blurPx > 0.05 ? `blur(${blurPx}px)` : undefined,
      }}
    >
      {children}
    </div>
  );
};
