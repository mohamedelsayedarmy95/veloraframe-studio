import { z } from "zod";
import { LengthSchema, TimeRefSchema } from "../engine/time/timeRef";
import { AudioAnalysisSchema } from "./analysis";
import { CaptionCueSchema } from "./captions";

/**
 * Schema slice owned by sound. Everything is optional except the musical grid, which comes either
 * from the film (`grid`) or from the music's analysis. Files live under public/.
 */

const Gain = z.number().min(-60).max(12).default(0);

export const MusicSchema = z.object({
  src: z.string().min(1),
  /** Output of `pnpm audio:analyze`. Supplies the grid (when none is given) and the spectral sources. */
  analysis: AudioAnalysisSchema.optional(),
  /** Film time at which the music starts. */
  at: TimeRefSchema.default(0),
  /** Seconds skipped at the head of the file. */
  trim: z.number().nonnegative().default(0),
  gainDb: Gain,
  fadeIn: LengthSchema.default(0),
  /** Fade that ends exactly on the film's last frame. */
  fadeOut: LengthSchema.default(0.6),
  /** Where the track came from and under which terms. Kept with the film for review. */
  license: z.string().optional(),
});

export const VoiceSchema = z.object({
  id: z.string().regex(/^[a-z0-9-]+$/, "voice ids are lowercase-kebab (they become markers)"),
  src: z.string().min(1),
  at: TimeRefSchema,
  /** Length of the file in seconds (`pnpm audio:analyze --info` prints it). */
  length: z.number().positive(),
  gainDb: Gain,
  /** Timed text, in seconds from the start of this file. */
  captions: z.array(CaptionCueSchema).default([]),
});

export const SfxSchema = z.object({
  src: z.string().min(1),
  at: TimeRefSchema,
  gainDb: Gain,
  /** Stereo files are kept as they are; this only delays or trims. */
  trim: z.number().nonnegative().default(0),
});

export const DuckSchema = z.object({
  /** Music level under the voice, relative to its own level. */
  amountDb: z.number().max(0).default(-10),
  attack: z.number().positive().default(0.25),
  release: z.number().positive().default(0.6),
});

export const AudioSchema = z
  .object({
    /** Musical grid. Optional when `music.analysis` is present. */
    grid: z
      .object({
        bpm: z.number().positive(),
        offset: z.number().default(0),
        beatsPerBar: z.number().int().positive().default(4),
      })
      .optional(),
    /** Scene cuts snap to the nearest bar or beat. */
    quantize: z.enum(["bar", "beat", "none"]).default("beat"),
    music: MusicSchema.optional(),
    voice: z.array(VoiceSchema).default([]),
    sfx: z.array(SfxSchema).default([]),
    /** Lowers the music while a voice is speaking. */
    duck: z.union([DuckSchema, z.literal(false)]).default({ amountDb: -10, attack: 0.25, release: 0.6 }),
  })
  .refine((a) => a.grid !== undefined || a.music?.analysis !== undefined, {
    path: ["grid"],
    message: "give audio.grid, or audio.music.analysis to take the grid from the track",
  });
export type AudioSpec = z.infer<typeof AudioSchema>;
