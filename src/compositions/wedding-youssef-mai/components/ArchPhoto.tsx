import React, { useId } from "react";
import { SafePhoto } from "./SafePhoto";
import { GOLD_GRADIENT, PAPER_GRADIENT } from "../styles";

const ARCH_PATH = "M0,1 L0,0.5 Q0,0.08 0.5,0 Q1,0.08 1,0.5 L1,1 Z";

export interface ArchPhotoProps {
  readonly source: string;
  readonly alt: string;
  readonly width: number;
  readonly height: number;
  readonly style?: React.CSSProperties;
  readonly imageStyle?: React.CSSProperties;
}

/** Pointed editorial arch with a 2 px gold reveal and a hairline outline. */
export const ArchPhoto: React.FC<ArchPhotoProps> = ({
  source,
  alt,
  width,
  height,
  style,
  imageStyle,
}) => {
  const clipId = `arch-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;

  return (
    <div
      style={{
        position: "relative",
        width,
        height,
        filter: "drop-shadow(0 30px 50px rgba(43, 33, 24, 0.18))",
        ...style,
      }}
    >
      <svg
        aria-hidden="true"
        width="0"
        height="0"
        style={{ position: "absolute" }}
      >
        <defs>
          <clipPath id={clipId} clipPathUnits="objectBoundingBox">
            <path d={ARCH_PATH} />
          </clipPath>
        </defs>
      </svg>
      <div
        style={{
          position: "absolute",
          inset: 0,
          clipPath: `url(#${clipId})`,
          background: GOLD_GRADIENT,
          padding: 2,
        }}
      >
        <div
          style={{
            width: "100%",
            height: "100%",
            clipPath: `url(#${clipId})`,
            overflow: "hidden",
            background: PAPER_GRADIENT,
          }}
        >
          <SafePhoto
            source={source}
            alt={alt}
            style={{ width: "100%", height: "100%" }}
            imageStyle={imageStyle}
          />
        </div>
      </div>
      <svg
        aria-hidden="true"
        viewBox="0 0 1 1"
        preserveAspectRatio="none"
        style={{
          position: "absolute",
          inset: 0,
          width: "100%",
          height: "100%",
          pointerEvents: "none",
        }}
      >
        <path
          d={ARCH_PATH}
          fill="none"
          stroke="rgba(198, 155, 79, 0.65)"
          strokeWidth={1.5}
          vectorEffect="non-scaling-stroke"
        />
      </svg>
    </div>
  );
};
