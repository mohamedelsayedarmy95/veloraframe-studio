import { lengthToSeconds, resolveTimeRef, type TimeContext } from "../engine/time/timeRef";
import type { AudioSpec } from "./schema";
import type { CaptionCue } from "./captions";

/** Resolved sound plan: absolute seconds and linear gains, ready for playback and captions. */
export interface PlannedClip {
  key: string;
  kind: "music" | "voice" | "sfx";
  src: string;
  /** Film time at which the clip starts, seconds. */
  start: number;
  /** Film time at which it must have stopped, seconds. */
  end: number;
  trim: number;
  gain: number;
  fadeIn: number;
  fadeOut: number;
}

export interface PlannedVoice {
  id: string;
  start: number;
  end: number;
  /** Cues in film time. */
  cues: CaptionCue[];
}

export interface AudioPlan {
  clips: PlannedClip[];
  voices: PlannedVoice[];
  duck: { amount: number; attack: number; release: number } | null;
}

export const dbToGain = (db: number) => 10 ** (db / 20);

const smooth = (x: number) => {
  const p = Math.min(1, Math.max(0, x));
  return p * p * (3 - 2 * p);
};

/**
 * Voice-over first: its start and end are added to `markers`, so later lines, effects and visuals can
 * refer to them ("@voice:intro:end+1b").
 */
export function planVoices(audio: AudioSpec, ctx: TimeContext, markers: Record<string, number>): PlannedVoice[] {
  return audio.voice.map((v) => {
    const start = resolveTimeRef(v.at, { ...ctx, markers });
    const end = Math.min(ctx.sceneLength, start + v.length);
    markers[`voice:${v.id}`] = start;
    markers[`voice:${v.id}:end`] = end;
    const shift = (c: { start: number; end: number }) => ({ start: start + c.start, end: start + c.end });
    return {
      id: v.id,
      start,
      end,
      cues: v.captions.map((c) => ({ ...c, ...shift(c), words: c.words?.map((w) => ({ ...w, ...shift(w) })) })),
    };
  });
}

export function planAudio(audio: AudioSpec, voices: PlannedVoice[], ctx: TimeContext): AudioPlan {
  const total = ctx.sceneLength;
  const clips: PlannedClip[] = [];
  if (audio.music) {
    const m = audio.music;
    const start = resolveTimeRef(m.at, ctx);
    const left = m.analysis ? start + m.analysis.duration - m.trim : total;
    clips.push({
      key: "music",
      kind: "music",
      src: m.src,
      start,
      end: Math.min(total, left),
      trim: m.trim,
      gain: dbToGain(m.gainDb),
      fadeIn: lengthToSeconds(m.fadeIn, ctx.fps, ctx.grid),
      fadeOut: lengthToSeconds(m.fadeOut, ctx.fps, ctx.grid),
    });
  }
  audio.voice.forEach((v, i) => {
    const { start, end } = voices[i];
    clips.push({
      key: `voice:${v.id}`,
      kind: "voice",
      src: v.src,
      start,
      end,
      trim: 0,
      gain: dbToGain(v.gainDb),
      fadeIn: 0,
      fadeOut: 0,
    });
  });
  audio.sfx.forEach((s, i) => {
    clips.push({
      key: `sfx:${i}`,
      kind: "sfx",
      src: s.src,
      start: resolveTimeRef(s.at, ctx),
      end: total,
      trim: s.trim,
      gain: dbToGain(s.gainDb),
      fadeIn: 0,
      fadeOut: 0,
    });
  });
  const duck =
    audio.duck && voices.length > 0
      ? { amount: dbToGain(audio.duck.amountDb), attack: audio.duck.attack, release: audio.duck.release }
      : null;
  return { clips, voices, duck };
}

/** Linear gain of a clip at film time t: own level × fades × ducking (music only). */
export function clipGain(plan: AudioPlan, clip: PlannedClip, t: number): number {
  if (t < clip.start || t >= clip.end) return 0;
  let g = clip.gain;
  if (clip.fadeIn > 0) g *= smooth((t - clip.start) / clip.fadeIn);
  if (clip.fadeOut > 0) g *= smooth((clip.end - t) / clip.fadeOut);
  if (clip.kind === "music" && plan.duck) {
    const { amount, attack, release } = plan.duck;
    // The music is already down when the first word lands, and returns after the last one.
    const covered = plan.voices.reduce(
      (k, v) => Math.max(k, Math.min(smooth((t - v.start + attack) / attack), smooth((v.end + release - t) / release))),
      0,
    );
    g *= 1 + (amount - 1) * covered;
  }
  return g;
}
