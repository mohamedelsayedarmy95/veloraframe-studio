import React from "react";
import { Img } from "remotion";
import { safeAsset } from "../lib/safeAsset";
import { FALLBACK_GRADIENT } from "../styles";
import { ArabicText } from "./ArabicText";

export interface SafePhotoProps {
  readonly source: string;
  readonly alt: string;
  readonly style?: React.CSSProperties;
  readonly imageStyle?: React.CSSProperties;
  readonly fallbackLabel?: string;
}

/**
 * Renders the photo when the prop is a valid image path; otherwise renders the
 * neutral paper gradient with a small monogram. Missing assets never throw.
 */
export const SafePhoto: React.FC<SafePhotoProps> = ({
  source,
  alt,
  style,
  imageStyle,
  fallbackLabel = "يوسف & مي",
}) => {
  const asset = safeAsset(source);

  return (
    <div
      style={{
        position: "relative",
        width: "100%",
        height: "100%",
        overflow: "hidden",
        background: FALLBACK_GRADIENT,
        ...style,
      }}
    >
      {asset.src ? (
        <Img
          src={asset.src}
          alt={alt}
          style={{
            width: "100%",
            height: "100%",
            objectFit: "cover",
            display: "block",
            ...imageStyle,
          }}
        />
      ) : (
        <div
          style={{
            position: "absolute",
            inset: 0,
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            gap: 18,
          }}
        >
          <span
            aria-hidden="true"
            style={{
              width: 120,
              height: 1,
              background: "rgba(198, 155, 79, 0.55)",
            }}
          />
          <ArabicText
            variant="h1"
            align="center"
            color="rgba(74, 28, 28, 0.38)"
          >
            {fallbackLabel}
          </ArabicText>
          <span
            aria-hidden="true"
            style={{
              width: 120,
              height: 1,
              background: "rgba(198, 155, 79, 0.55)",
            }}
          />
        </div>
      )}
    </div>
  );
};
