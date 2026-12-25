import type React from "react";
import { ARABIC_FAMILY } from "../../typography/localFonts";

/** Rules for setting and animating Arabic. No React and no DOM here, so they are unit-testable. */

const ARABIC = /\p{Script=Arabic}/u;
export const hasArabic = (text: string) => ARABIC.test(text);

/** Right-to-left when Arabic letters are at least as many as Latin ones, whichever comes first. */
export function directionOf(text: string): "rtl" | "ltr" {
  const arabic = text.match(/\p{Script=Arabic}/gu)?.length ?? 0;
  const latin = text.match(/\p{Script=Latin}/gu)?.length ?? 0;
  return arabic > 0 && arabic * 2 >= latin ? "rtl" : "ltr";
}

/**
 * Arabic typography on top of a role's style: its own typeface first, no tracking (it would cut the
 * joins), no capitals, and enough line height for dots and vowel marks.
 */
export function arabicStyle<T extends React.CSSProperties & { fontSize: number }>(style: T, small = false): T {
  return {
    ...style,
    // Tiny tracked capitals are a Latin device; Arabic at that size needs to be larger to be read.
    fontSize: style.fontSize * (small ? 1.5 : 1),
    fontFamily: `${ARABIC_FAMILY}, ${style.fontFamily}`,
    letterSpacing: 0,
    textTransform: "none",
    lineHeight: Math.max(1.34, Number(style.lineHeight) || 0),
  };
}

/** `style`, adjusted when the text is Arabic. For labels that sit outside the word reveals. */
export const scriptStyle = <T extends React.CSSProperties & { fontSize: number }>(
  text: string,
  style: T,
  small = false,
): T => (hasArabic(text) ? arabicStyle(style, small) : style);

export interface TextUnit {
  text: string;
  /** Character offset in the source text (for emphasis). */
  start: number;
  /** Reading direction of the unit itself. */
  dir: "rtl" | "ltr";
  /** A line break in the source precedes this unit. */
  newline: boolean;
}

/**
 * Splits text into units that can move on their own. A unit is one word, except that neighbouring
 * Latin words inside a right-to-left line stay together: as separate boxes they would be laid out
 * right to left, and "Motion Engine" would read "Engine Motion".
 */
export function textUnits(text: string): TextUnit[] {
  const base = directionOf(text);
  const units: TextUnit[] = [];
  for (const m of text.matchAll(/\S+/g)) {
    const start = m.index;
    const gap = text.slice(
      units.length ? units[units.length - 1].start + units[units.length - 1].text.length : 0,
      start,
    );
    const newline = gap.includes("\n");
    const dir = hasArabic(m[0]) ? "rtl" : /[\p{L}\p{N}]/u.test(m[0]) ? "ltr" : base;
    const last = units[units.length - 1];
    if (base === "rtl" && last && !newline && dir === "ltr" && last.dir === "ltr") {
      last.text += gap + m[0];
      continue;
    }
    units.push({ text: m[0], start, dir, newline });
  }
  return units;
}

/** Letters with their vowel marks attached, and where each one starts in the text. */
export const letterClusters = (text: string): Array<{ text: string; start: number }> =>
  [...text.matchAll(/\P{M}\p{M}*|\p{M}+/gu)].map((m) => ({ text: m[0], start: m.index }));

// Letters that never connect to the letter after them.
const NO_JOIN_AFTER =
  /[\u0621-\u0625\u0627\u0629\u062f-\u0632\u0648\u0649\u0671-\u0673\u0675-\u0677\u0688-\u0699\u06c0\u06c3-\u06cb\u06cd\u06cf\u06d2\u06d3\u06d5]/;
const MARK = /\p{Mn}/u;

/**
 * Where a word can be stretched with a kashida: after a letter that joins forward and before one
 * that joins back, never inside lam-alef, and late in the word, as calligraphers place it.
 */
export function kashidaPoint(word: string): number | null {
  const letters = [...word.matchAll(/[\u0621-\u064a\u066e-\u06d3]/g)];
  for (let i = letters.length - 2; i >= 0; i--) {
    const a = letters[i][0];
    const b = letters[i + 1][0];
    if (NO_JOIN_AFTER.test(a) || b === "\u0621" || (a === "\u0644" && /[\u0622\u0623\u0625\u0627]/.test(b))) continue;
    let at = letters[i].index + 1;
    while (at < word.length && MARK.test(word[at])) at++;
    if (at === letters[i + 1].index) return at;
  }
  return null;
}
