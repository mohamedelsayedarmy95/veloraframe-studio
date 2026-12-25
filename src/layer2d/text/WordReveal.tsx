import React from "react";
import { useCurrentFrame, useVideoConfig } from "remotion";
import { measureText } from "@remotion/layout-utils";
import { appSpring, type SpringPresetName } from "../../motion/springPresets";
import type { Reveal } from "../schema";
import { directionOf, kashidaPoint, letterClusters, textUnits, type TextUnit } from "./arabic";

/**
 * Word-level reveals for any script. Each unit is one browser-shaped run, so Arabic letters stay
 * joined through the whole animation; the order of appearance is the reading order.
 */

const clamp = (x: number) => Math.min(1, Math.max(0, x));
const JOINER = "\u200d";

interface UnitProps {
  unit: TextUnit;
  /** Frames since this unit's turn. */
  local: number;
  color: string;
  accent: string;
  fontSize: number;
  spring: SpringPresetName;
}

/** Room around a word so that masks never cut dots, tails or vowel marks. */
const PAD = 0.32;
const pad: React.CSSProperties = { padding: `${PAD}em 0.12em`, margin: `-${PAD}em -0.12em` };

const MaskedRise: React.FC<UnitProps> = ({ unit, local, color, spring }) => {
  const { fps } = useVideoConfig();
  const p = appSpring({ frame: local, fps, preset: spring });
  return (
    <span style={{ display: "inline-block", overflow: "hidden", ...pad }}>
      <span
        style={{
          display: "inline-block",
          color,
          transform: `translateY(${(1 - p) * 135}%)`,
          opacity: local < 0 ? 0 : 1,
        }}
      >
        {unit.text}
      </span>
    </span>
  );
};

/** A soft edge travels along the word; a bright band rides on it, like ink still wet. */
const Wipe: React.FC<UnitProps> = ({ unit, local, color, accent }) => {
  const { fps } = useVideoConfig();
  const length = 0.34 * fps + unit.text.length * 0.035 * fps;
  const p = clamp(local / length);
  const eased = 1 - (1 - p) ** 2.2;
  const to = unit.dir === "rtl" ? "left" : "right";
  const edge = eased * 128 - 14; // travels from before the word to past its end
  const ink = `linear-gradient(to ${to}, #000 ${edge - 12}%, transparent ${edge + 2}%)`;
  const front = `linear-gradient(to ${to}, transparent ${edge - 16}%, #000 ${edge - 6}%, #000 ${edge - 2}%, transparent ${edge + 4}%)`;
  const masked = (image: string): React.CSSProperties => ({ maskImage: image, WebkitMaskImage: image });
  if (p >= 1) return <span style={{ display: "inline-block", color, ...pad }}>{unit.text}</span>;
  return (
    <span style={{ display: "inline-block", position: "relative", ...pad }}>
      <span style={{ color, ...masked(ink), display: "inline-block", ...pad }}>{unit.text}</span>
      <span
        aria-hidden
        style={{
          position: "absolute",
          left: 0,
          top: 0,
          color: accent,
          ...masked(front),
          display: "inline-block",
          padding: pad.padding,
          filter: `drop-shadow(0 0 0.18em ${accent})`,
        }}
      >
        {unit.text}
      </span>
    </span>
  );
};

const BlurIn: React.FC<UnitProps> = ({ unit, local, color, fontSize, spring }) => {
  const { fps } = useVideoConfig();
  const p = clamp(appSpring({ frame: local, fps, preset: spring }));
  return (
    <span
      style={{
        display: "inline-block",
        color,
        opacity: p,
        transform: `translateY(${(1 - p) * fontSize * 0.18}px)`,
        filter: p < 1 ? `blur(${((1 - p) * fontSize) / 5}px)` : undefined,
      }}
    >
      {unit.text}
    </span>
  );
};

const Pop: React.FC<UnitProps> = ({ unit, local, color, fontSize }) => {
  const { fps } = useVideoConfig();
  const p = appSpring({ frame: local, fps, preset: "appleBouncy" });
  return (
    <span
      style={{
        display: "inline-block",
        color,
        opacity: clamp(p * 2.5),
        transform: `translateY(${(1 - p) * fontSize * 0.3}px) scale(${0.55 + 0.45 * p})`,
        transformOrigin: "50% 80%",
      }}
    >
      {unit.text}
    </span>
  );
};

/** Lands from large in five frames, then the impact settles. */
const Slam: React.FC<UnitProps> = ({ unit, local, color, fontSize }) => {
  const { fps } = useVideoConfig();
  const fall = clamp(local / (0.1 * fps));
  const after = Math.max(0, local / fps - 0.1);
  const settle = after > 0 ? 0.05 * Math.exp(-after * 16) * Math.cos(after * 46) : 0;
  const scale = 1 + (1 - fall ** 2.4) * 1.5 - settle;
  return (
    <span
      style={{
        display: "inline-block",
        color,
        opacity: clamp(fall * 1.6),
        transform: `scale(${scale})`,
        filter: fall < 1 ? `blur(${(1 - fall) * fontSize * 0.12}px)` : undefined,
      }}
    >
      {unit.text}
    </span>
  );
};

/**
 * Kashida: the join between two letters opens long, then draws the word together. The stretch is a
 * real tatweel glyph scaled along the baseline, so stroke weight and height match the typeface.
 */
const Kashida: React.FC<UnitProps & { reach: number; tatweel: number }> = ({
  unit,
  local,
  color,
  reach,
  tatweel,
  fontSize,
  ...rest
}) => {
  const { fps } = useVideoConfig();
  const at = unit.dir === "rtl" ? kashidaPoint(unit.text) : null;
  if (at === null) return <Wipe unit={unit} local={local} color={color} fontSize={fontSize} {...rest} />;
  // Opens fast, holds its breath, then draws together: the pause is what reads as calligraphy.
  const s = local / fps;
  const seen = clamp(s / 0.34);
  const open = 1 - (1 - clamp(s / 0.3)) ** 3;
  const close = clamp((s - 0.38) / 0.62);
  const stretch = open * (1 - (close < 1 ? 1 - (1 - close) ** 4 : 1)) * reach;
  const edge = seen * 130 - 15;
  const mask = seen < 1 ? `linear-gradient(to left, #000 ${edge - 14}%, transparent ${edge}%)` : undefined;
  const wrap: React.CSSProperties = {
    display: "inline-block",
    whiteSpace: "nowrap",
    color,
    maskImage: mask,
    WebkitMaskImage: mask,
    opacity: local < 0 ? 0 : 1,
    ...pad,
  };
  // Below a hairline the word is set whole again, which also restores its exact kerning.
  if (stretch < 0.4) return <span style={wrap}>{unit.text}</span>;
  return (
    <span style={wrap}>
      <span>{unit.text.slice(0, at) + JOINER}</span>
      <span style={{ display: "inline-block", width: stretch, position: "relative" }}>
        {"\u00a0"}
        {/* Slightly longer than its slot on both sides, so no seam shows at the joins. */}
        <span
          style={{
            position: "absolute",
            right: -0.03 * fontSize,
            top: 0,
            transformOrigin: "100% 50%",
            transform: `scaleX(${(stretch + 0.06 * fontSize) / tatweel})`,
          }}
        >
          {"\u0640"}
        </span>
      </span>
      <span>{JOINER + unit.text.slice(at)}</span>
    </span>
  );
};

const VIEWS = { maskedRise: MaskedRise, wipe: Wipe, blurIn: BlurIn, pop: Pop, slam: Slam } as const;
const STAGGER: Record<string, number> = {
  maskedRise: 0.055,
  wipe: 0.11,
  blurIn: 0.07,
  pop: 0.06,
  slam: 0.125,
  kashida: 0.12,
};

/** Letters appear one by one inside an unbroken run: the joins are formed by the browser as usual. */
const Typed: React.FC<{ text: string; tint: (offset: number) => string; accent: string }> = ({
  text,
  tint,
  accent,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const letters = letterClusters(text);
  const count = Math.floor((frame / fps) * 26);
  return (
    <>
      {letters.map((letter, i) => (
        <span
          key={i}
          style={{
            opacity: i < count ? 1 : 0,
            color: i >= count - 1 && count <= letters.length ? accent : tint(letter.start),
          }}
        >
          {letter.text}
        </span>
      ))}
    </>
  );
};

export const WordReveal: React.FC<{
  text: string;
  reveal: Reveal;
  /** Per character: does it belong to an emphasised phrase? */
  mask: boolean[];
  ink: string;
  accent: string;
  style: React.CSSProperties & { fontSize: number };
  boxWidth: number;
  spring: SpringPresetName;
}> = ({ text, reveal, mask, ink, accent, style, boxWidth, spring }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const units = React.useMemo(() => textUnits(text), [text]);
  const dir = directionOf(text);
  const tint = (offset: number) => (mask[offset] ? accent : ink);
  const kind = reveal === "perGlyph" || reveal === "scramble" ? "wipe" : reveal;

  if (kind === "typewriter")
    return (
      <div dir={dir} style={style}>
        <Typed text={text} tint={tint} accent={accent} />
      </div>
    );
  if (kind === "hold" || kind === "fade") {
    const p = kind === "hold" ? 1 : clamp(appSpring({ frame, fps, preset: spring }));
    return (
      <div dir={dir} style={{ ...style, opacity: p, transform: `translateY(${(1 - p) * style.fontSize * 0.26}px)` }}>
        {units.map((u, i) => (
          <React.Fragment key={i}>
            {u.newline ? <br /> : i > 0 ? " " : null}
            <span style={{ color: tint(u.start) }}>{u.text}</span>
          </React.Fragment>
        ))}
      </div>
    );
  }

  let reach = 0;
  let tatweel = 1;
  if (kind === "kashida") {
    const measure = (t: string) =>
      measureText({
        text: t,
        fontFamily: String(style.fontFamily),
        fontSize: style.fontSize,
        fontWeight: String(style.fontWeight),
        letterSpacing: "0",
        validateFontIsLoaded: false,
      }).width;
    tatweel = Math.max(1, measure("\u0640"));
    // Every open line must fit on the line it settles into, or words would jump between lines.
    const rooms = text.split("\n").flatMap((line) => {
      const stretchy = textUnits(line).filter((u) => u.dir === "rtl" && kashidaPoint(u.text) !== null).length;
      return stretchy ? [(boxWidth * 0.97 - measure(line)) / stretchy] : [];
    });
    reach = rooms.length ? Math.max(0, Math.min(style.fontSize * 2.2, ...rooms)) : 0;
  }
  return (
    <div dir={dir} style={style}>
      {units.map((unit, i) => {
        const props: UnitProps = {
          unit,
          local: frame - i * STAGGER[kind] * fps,
          color: tint(unit.start),
          accent,
          fontSize: style.fontSize,
          spring,
        };
        const View = VIEWS[kind as keyof typeof VIEWS];
        return (
          <React.Fragment key={i}>
            {unit.newline ? <br /> : i > 0 ? " " : null}
            {kind === "kashida" ? <Kashida {...props} reach={reach} tatweel={tatweel} /> : <View {...props} />}
          </React.Fragment>
        );
      })}
    </div>
  );
};
