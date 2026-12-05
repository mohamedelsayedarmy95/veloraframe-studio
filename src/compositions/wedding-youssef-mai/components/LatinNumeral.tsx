import React from "react";
import { FONT_FAMILY } from "../styles";

export interface LatinNumeralProps {
  readonly children: React.ReactNode;
  readonly style?: React.CSSProperties;
}

/**
 * Latin numerals use Archivo and a small intentional negative tracking. The date line
 * is the only place Latin digits appear; decorative years inside the seal use Arabic-
 * Indic numerals instead.
 */
export const LatinNumeral: React.FC<LatinNumeralProps> = ({ children, style }) => {
  return (
    <span
      dir="ltr"
      lang="en"
      style={{
        display: "inline-block",
        fontFamily: FONT_FAMILY.numeral,
        fontVariantNumeric: "lining-nums tabular-nums",
        letterSpacing: "-0.03em",
        ...style,
      }}
    >
      {children}
    </span>
  );
};
