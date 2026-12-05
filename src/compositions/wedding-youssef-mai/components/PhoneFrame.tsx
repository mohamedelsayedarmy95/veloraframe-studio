import React from "react";
import type { WeddingPalette } from "../schema";
import { SAFE, SHADOW } from "../styles";

export interface PhoneFrameProps {
  readonly palette: WeddingPalette;
  readonly children: React.ReactNode;
  readonly width?: number;
  readonly height?: number;
}

/**
 * Bevel, inner glass, camera island, and 48 px content padding. The frame is a
 * supporting prop, not the hero: it holds the directions card in beat four.
 */
export const PhoneFrame: React.FC<PhoneFrameProps> = ({
  palette,
  children,
  width = 400,
  height = 820,
}) => {
  return (
    <div
      style={{
        position: "relative",
        width,
        height,
        borderRadius: 54,
        padding: 10,
        background:
          "linear-gradient(145deg, #4A3A2A 0%, #2B2118 48%, #6B553A 100%)",
        border: "1px solid rgba(198, 155, 79, 0.55)",
        boxShadow: SHADOW.phone,
      }}
    >
      <div
        style={{
          position: "relative",
          width: "100%",
          height: "100%",
          borderRadius: 44,
          overflow: "hidden",
          background: palette.cream,
          border: "1px solid rgba(255, 255, 255, 0.10)",
        }}
      >
        <div
          style={{
            position: "absolute",
            top: 12,
            insetInlineStart: 0,
            insetInlineEnd: 0,
            marginInline: "auto",
            width: 112,
            height: 26,
            borderRadius: 20,
            background: "#1A130E",
            zIndex: 3,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <span
            aria-hidden="true"
            style={{
              width: 8,
              height: 8,
              borderRadius: "50%",
              background: palette.gold,
              opacity: 0.8,
            }}
          />
        </div>
        <div
          style={{
            position: "absolute",
            inset: 0,
            padding: SAFE.phonePadding,
            paddingTop: SAFE.phonePadding + 18,
          }}
        >
          {children}
        </div>
        <div
          aria-hidden="true"
          style={{
            position: "absolute",
            inset: 0,
            background:
              "linear-gradient(120deg, rgba(255, 255, 255, 0.18) 0%, rgba(255, 255, 255, 0.04) 28%, transparent 52%)",
            pointerEvents: "none",
          }}
        />
      </div>
      <span
        aria-hidden="true"
        style={{
          position: "absolute",
          insetInlineEnd: -3,
          top: 180,
          width: 3,
          height: 54,
          borderRadius: 2,
          background: "#8A6A3A",
        }}
      />
      <span
        aria-hidden="true"
        style={{
          position: "absolute",
          insetInlineEnd: -3,
          top: 250,
          width: 3,
          height: 84,
          borderRadius: 2,
          background: "#8A6A3A",
        }}
      />
    </div>
  );
};
