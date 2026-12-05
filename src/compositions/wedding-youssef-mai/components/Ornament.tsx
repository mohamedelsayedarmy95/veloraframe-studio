import React from "react";

export interface DiamondProps {
  readonly size?: number;
  readonly color: string;
  readonly style?: React.CSSProperties;
}

export const Diamond: React.FC<DiamondProps> = ({ size = 8, color, style }) => {
  return (
    <span
      aria-hidden="true"
      style={{
        display: "inline-block",
        width: size,
        height: size,
        background: color,
        transform: "rotate(45deg)",
        flexShrink: 0,
        ...style,
      }}
    />
  );
};

export interface GoldRuleProps {
  readonly width: number | string;
  readonly color: string;
  readonly thickness?: number;
  readonly diamondSize?: number;
  readonly opacity?: number;
  readonly style?: React.CSSProperties;
}

export const GoldRule: React.FC<GoldRuleProps> = ({
  width,
  color,
  thickness = 1,
  diamondSize = 7,
  opacity = 0.55,
  style,
}) => {
  return (
    <div
      aria-hidden="true"
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        gap: 12,
        width,
        opacity,
        ...style,
      }}
    >
      <span
        style={{
          flex: 1,
          height: thickness,
          background: `linear-gradient(90deg, transparent, ${color})`,
        }}
      />
      <Diamond size={diamondSize} color={color} />
      <span
        style={{
          flex: 1,
          height: thickness,
          background: `linear-gradient(90deg, ${color}, transparent)`,
        }}
      />
    </div>
  );
};

export interface FiligreeProps {
  readonly draw: number;
  readonly color: string;
  readonly width?: number;
}

/**
 * Symmetric leafy scroll. Every path shares the same normalized draw value so the
 * ornament writes itself in once, never loops.
 */
export const Filigree: React.FC<FiligreeProps> = ({ draw, color, width = 520 }) => {
  const dash = 1 - draw;
  return (
    <svg
      aria-hidden="true"
      width={width}
      height={width * 0.32}
      viewBox="0 0 520 166"
      fill="none"
    >
      <g
        stroke={color}
        strokeWidth={1.3}
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      >
        <path
          d="M260 12 C260 52 260 96 260 154"
          pathLength={1}
          strokeDasharray="1"
          strokeDashoffset={dash}
        />
        <path
          d="M260 42 C218 42 194 62 194 88 C194 110 212 122 234 118 C248 116 254 105 248 95 C242 85 228 87 226 98"
          pathLength={1}
          strokeDasharray="1"
          strokeDashoffset={dash}
        />
        <path
          d="M260 42 C302 42 326 62 326 88 C326 110 308 122 286 118 C272 116 266 105 272 95 C278 85 292 87 294 98"
          pathLength={1}
          strokeDasharray="1"
          strokeDashoffset={dash}
        />
        <path
          d="M260 78 C228 78 210 92 210 110 C210 124 222 132 238 128"
          pathLength={1}
          strokeDasharray="1"
          strokeDashoffset={dash}
        />
        <path
          d="M260 78 C292 78 310 92 310 110 C310 124 298 132 282 128"
          pathLength={1}
          strokeDasharray="1"
          strokeDashoffset={dash}
        />
        <path
          d="M260 116 C244 116 234 124 234 136 C234 146 242 152 252 150"
          pathLength={1}
          strokeDasharray="1"
          strokeDashoffset={dash}
        />
        <path
          d="M260 116 C276 116 286 124 286 136 C286 146 278 152 268 150"
          pathLength={1}
          strokeDasharray="1"
          strokeDashoffset={dash}
        />
      </g>
      <g fill={color}>
        <path d="M260 0 L267 8 L260 16 L253 8 Z" />
        <path d="M260 150 L266 157 L260 164 L254 157 Z" />
      </g>
    </svg>
  );
};

export interface PinIconProps {
  readonly color: string;
  readonly size?: number;
}

export const PinIcon: React.FC<PinIconProps> = ({ color, size = 26 }) => {
  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
    >
      <path
        d="M12 21s7-6.1 7-12a7 7 0 1 0-14 0c0 5.9 7 12 7 12Z"
        stroke={color}
        strokeWidth={1.5}
      />
      <circle cx="12" cy="9" r="2.5" fill={color} />
    </svg>
  );
};
