import { z } from "zod";

/** Captions: cues of timed words, in seconds from the start of their voice file. */

export const CaptionWordSchema = z.object({
  text: z.string().min(1),
  start: z.number().nonnegative(),
  end: z.number().nonnegative(),
});
export type CaptionWord = z.infer<typeof CaptionWordSchema>;

export const CaptionCueSchema = z.object({
  text: z.string().min(1),
  start: z.number().nonnegative(),
  end: z.number().nonnegative(),
  /** Exact word times (from a speech engine or an aligner). Estimated from the cue when absent. */
  words: z.array(CaptionWordSchema).optional(),
});
export type CaptionCue = z.infer<typeof CaptionCueSchema>;

/** Marks and joiners take no time to say. */
const SILENT = /[\p{Mn}\u0640\u200c-\u200f]/gu;

/** Words of a cue. Without exact times, each word gets time in proportion to its spoken letters. */
export function cueWords(cue: CaptionCue): CaptionWord[] {
  if (cue.words?.length) return cue.words;
  const words = cue.text.split(/\s+/).filter(Boolean);
  // The constant stands for the onset every word has, however short it is.
  const weights = words.map((w) => 1.5 + w.replace(SILENT, "").length);
  const total = weights.reduce((a, b) => a + b, 0);
  let cursor = cue.start;
  return words.map((text, i) => {
    const start = cursor;
    cursor += ((cue.end - cue.start) * weights[i]) / total;
    return { text, start, end: cursor };
  });
}

/** Groups words into screens of at most `max` words, never mixing two cues and never leaving one word alone. */
export function captionPages(cues: CaptionCue[], max: number): CaptionWord[][] {
  return cues.flatMap((cue) => {
    const words = cueWords(cue);
    const count = Math.max(1, Math.ceil(words.length / max));
    const size = Math.ceil(words.length / count);
    return Array.from({ length: count }, (_, i) => words.slice(i * size, (i + 1) * size)).filter(
      (page) => page.length > 0,
    );
  });
}

export interface CaptionPage {
  words: CaptionWord[];
  /** On screen from here to there, film time. */
  start: number;
  end: number;
}

/** Caption screens: each appears with its first word and stays readable until the next one needs the space. */
export function planCaptions(cues: CaptionCue[], maxWords: number, filmEnd: number): CaptionPage[] {
  const LEAD = 0.08;
  const HOLD = 0.7;
  const pages = captionPages(
    [...cues].sort((a, b) => a.start - b.start),
    maxWords,
  );
  return pages.map((words, i) => {
    const next = pages[i + 1]?.[0].start ?? Infinity;
    return {
      words,
      start: Math.max(0, words[0].start - LEAD),
      end: Math.min(filmEnd, next - LEAD, words[words.length - 1].end + HOLD),
    };
  });
}

const CUE = /(\d+):(\d{2}):(\d{2})[.,](\d{3})\s*-->\s*(\d+):(\d{2}):(\d{2})[.,](\d{3})/;

/** SRT or WebVTT text to cues. */
export function parseSubtitles(text: string): CaptionCue[] {
  const cues: CaptionCue[] = [];
  for (const block of text
    .replace(/^\uFEFF/, "")
    .replace(/\r/g, "")
    .split(/\n{2,}/)) {
    const lines = block.split("\n");
    const at = lines.findIndex((l) => CUE.test(l));
    if (at < 0) continue;
    const m = CUE.exec(lines[at])!.slice(1).map(Number);
    const content = lines
      .slice(at + 1)
      .join(" ")
      .replace(/<[^>]+>/g, "")
      .trim();
    if (!content) continue;
    cues.push({
      text: content,
      start: m[0] * 3600 + m[1] * 60 + m[2] + m[3] / 1000,
      end: m[4] * 3600 + m[5] * 60 + m[6] + m[7] / 1000,
    });
  }
  if (cues.length === 0) throw new Error("No cues found. Expected SRT or WebVTT text.");
  // Speech engines often overlap neighbouring cues by a few milliseconds.
  return cues.map((c, i) => ({ ...c, end: Math.max(c.start, Math.min(c.end, cues[i + 1]?.start ?? c.end)) }));
}
