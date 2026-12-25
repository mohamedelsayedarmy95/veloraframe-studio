import React from "react";
import { interpolateColors, Sequence, useCurrentFrame, useVideoConfig } from "remotion";
import { measureText } from "@remotion/layout-utils";
import type { CaptionPage, CaptionWord } from "../../audio/captions";
import type { CompiledFilm } from "../../engine/compile/compile";
import { appSpring } from "../../motion/springPresets";
import { cssColor, elementBox, typeStyle } from "../layout";
import { arabicStyle, directionOf, hasArabic } from "./arabic";

/** The voice-over as timed text. Each page is one short phrase; words follow the voice exactly. */

const clamp = (x: number) => Math.min(1, Math.max(0, x));

/** Neighbouring words of the same direction, so a Latin phrase inside Arabic keeps its own order. */
function runs(words: CaptionWord[], base: "rtl" | "ltr") {
  const out: { dir: "rtl" | "ltr"; words: CaptionWord[] }[] = [];
  for (const w of words) {
    const dir = hasArabic(w.text) ? "rtl" : /\p{Script=Latin}/u.test(w.text) ? "ltr" : base;
    const last = out[out.length - 1];
    if (last?.dir === dir) last.words.push(w);
    else out.push({ dir, words: [w] });
  }
  return out;
}

const Page: React.FC<{ page: CaptionPage; from: number; compiled: CompiledFilm }> = ({ page, from, compiled }) => {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const { look, palette } = compiled;
  const spec = compiled.spec.captions!;
  const text = page.words.map((w) => w.text).join(" ");
  const dir = directionOf(text);
  const { style: box, width: boxWidth } = elementBox(spec, { width, height });
  const role = typeStyle(spec.role, look, { width, height });
  const base = hasArabic(text) ? arabicStyle(role) : role;
  const longest = Math.max(
    ...page.words.map(
      (w) =>
        measureText({
          text: w.text,
          fontFamily: String(base.fontFamily),
          fontSize: base.fontSize,
          fontWeight: String(base.fontWeight),
          letterSpacing: String(base.letterSpacing),
          validateFontIsLoaded: false,
        }).width,
    ),
  );
  const fontSize = base.fontSize * Math.min(1, (boxWidth / longest) * 0.95);

  const t = (from + frame) / fps;
  const enter = clamp(appSpring({ frame, fps, preset: "appleSnappy" }));
  const leave = clamp((page.end - t) / 0.14);
  const ink = palette.ink;
  const lit = cssColor(spec.highlight, palette);
  const plate: React.CSSProperties = spec.plate
    ? {
        backgroundColor: `${palette.base}c4`,
        borderRadius: fontSize * 0.28,
        padding: `${fontSize * 0.2}px ${fontSize * 0.55}px`,
        boxDecorationBreak: "clone",
      }
    : { textShadow: `0 ${fontSize * 0.03}px ${fontSize * 0.42}px ${palette.base}` };

  const word = (w: CaptionWord, key: number) => {
    if (spec.style === "clean") return <span key={key}>{w.text}</span>;
    if (spec.style === "pop") {
      const p = appSpring({ frame: Math.round((t - w.start) * fps), fps, preset: "appleBouncy" });
      const now = clamp((t - w.start) / 0.06) * clamp((w.end + 0.12 - t) / 0.16);
      return (
        <span
          key={key}
          style={{
            display: "inline-block",
            opacity: t < w.start ? 0 : clamp(p * 3),
            transform: `scale(${0.7 + 0.3 * p})`,
            color: interpolateColors(now, [0, 1], [ink, lit]),
          }}
        >
          {w.text}
        </span>
      );
    }
    // Karaoke only changes colour, so the phrase never moves and stays easy to read.
    const now = clamp((t - w.start) / 0.07) * clamp((w.end + 0.1 - t) / 0.14);
    return (
      <span
        key={key}
        style={{
          color: interpolateColors(now, [0, 1], [ink, lit]),
          opacity: t < w.start ? 0.42 + 0.58 * clamp(1 - (w.start - t) / 0.08) : 1,
        }}
      >
        {w.text}
      </span>
    );
  };
  return (
    <div style={box}>
      <div
        dir={dir}
        style={{
          ...base,
          fontSize,
          color: ink,
          textAlign: "center",
          textWrap: "balance",
          opacity: enter * leave,
          transform: `translateY(${(1 - enter) * fontSize * 0.22}px)`,
        }}
      >
        <span style={plate}>
          {runs(page.words, dir).map((run, r) => (
            <React.Fragment key={r}>
              {r > 0 ? " " : null}
              <span dir={run.dir}>
                {run.words.map((w, i) => (
                  <React.Fragment key={i}>
                    {i > 0 ? " " : null}
                    {word(w, i)}
                  </React.Fragment>
                ))}
              </span>
            </React.Fragment>
          ))}
        </span>
      </div>
    </div>
  );
};

export const Captions: React.FC<{ compiled: CompiledFilm }> = ({ compiled }) => {
  const { fps } = useVideoConfig();
  return (
    <>
      {compiled.captions.map((page, i) => {
        const from = Math.round(page.start * fps);
        const end = Math.round(page.end * fps);
        if (end <= from) return null;
        return (
          <Sequence key={i} from={from} durationInFrames={end - from} layout="none" name={`caption ${i + 1}`}>
            <Page page={page} from={from} compiled={compiled} />
          </Sequence>
        );
      })}
    </>
  );
};
