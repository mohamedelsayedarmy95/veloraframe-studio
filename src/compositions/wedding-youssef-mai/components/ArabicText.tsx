import React from "react";
import { FONT_FAMILY, LINE_HEIGHT, TYPE_SCALE } from "../styles";

export type TextVariant = keyof typeof TYPE_SCALE;

const VARIANT_FONT: Record<TextVariant, string> = {
  display: FONT_FAMILY.display,
  h1: FONT_FAMILY.display,
  h2: FONT_FAMILY.display,
  body: FONT_FAMILY.body,
  caption: FONT_FAMILY.label,
  micro: FONT_FAMILY.label,
};

export interface ArabicTextProps {
  readonly children: React.ReactNode;
  readonly variant?: TextVariant;
  readonly color?: string;
  readonly align?: "start" | "center" | "end";
  readonly style?: React.CSSProperties;
  readonly as?: "div" | "p" | "span";
}

/** RTL text wrapper: fixed type scale, zero letter-spacing, logical alignment. */
export const ArabicText: React.FC<ArabicTextProps> = ({
  children,
  variant = "body",
  color,
  align = "start",
  style,
  as: Tag = "div",
}) => {
  return (
    <Tag
      dir="rtl"
      lang="ar"
      style={{
        margin: 0,
        fontFamily: VARIANT_FONT[variant],
        fontSize: TYPE_SCALE[variant],
        lineHeight: LINE_HEIGHT[variant],
        letterSpacing: 0,
        color,
        textAlign: align,
        ...style,
      }}
    >
      {children}
    </Tag>
  );
};
