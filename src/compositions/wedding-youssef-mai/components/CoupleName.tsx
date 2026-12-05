import React from "react";
import { ArabicText, type TextVariant } from "./ArabicText";

export interface CoupleNameProps {
  readonly displayName: string;
  readonly color: string;
  readonly ampersandColor: string;
  readonly variant?: TextVariant;
  readonly style?: React.CSSProperties;
}

/**
 * Keeps the editable "groom & bride" string intact while giving the Latin ampersand a
 * lighter Inter face. The Arabic runs stay in Amiri and never receive letter-spacing.
 */
export const CoupleName: React.FC<CoupleNameProps> = ({
  displayName,
  color,
  ampersandColor,
  variant = "display",
  style,
}) => {
  const parts = displayName.split("&");
  if (parts.length !== 2) {
    return (
      <ArabicText variant={variant} color={color} align="center" style={style}>
        {displayName}
      </ArabicText>
    );
  }

  return (
    <ArabicText variant={variant} color={color} align="center" style={style}>
      {parts[0]}
      <span
        dir="ltr"
        style={{
          display: "inline-block",
          fontFamily: '"Inter", "Archivo", serif',
          fontWeight: 400,
          fontSize: "0.58em",
          lineHeight: 1,
          color: ampersandColor,
          paddingInline: "0.10em",
          verticalAlign: "0.06em",
        }}
      >
        &
      </span>
      {parts[1]}
    </ArabicText>
  );
};
