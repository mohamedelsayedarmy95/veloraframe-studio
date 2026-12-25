import type { Section } from "../../src/engine/direct/direct";
import {
  bass,
  bell,
  clap,
  echo,
  hat,
  hz,
  impact,
  kick,
  master,
  pad,
  pluck,
  RATE,
  reverb,
  riser,
  shimmer,
  Track,
} from "./synth";

/**
 * The engine's own music, written to a film's length and shape. Original material, synthesized
 * locally. The same arrangement always gives the same samples.
 */

export interface Arrangement {
  bpm: number;
  sections: Section[];
  /** gentle leaves out the drums. */
  energy?: "gentle" | "driving";
}

type Chord = { root: string; notes: string[] };
const CHORDS: Record<"Dm" | "Bb" | "F" | "C", Chord> = {
  Dm: { root: "D2", notes: ["D3", "A3", "F4", "C5"] },
  Bb: { root: "A#1", notes: ["D3", "A#3", "F4", "A4"] },
  F: { root: "F2", notes: ["C3", "A3", "F4", "G4"] },
  C: { root: "C2", notes: ["E3", "G3", "D4", "C5"] },
};
const PROGRESSIONS: Record<Section["kind"], Array<keyof typeof CHORDS>> = {
  intro: ["Dm"],
  groove: ["Dm", "Bb", "F", "C"],
  breakdown: ["Bb", "C"],
  full: ["Dm", "Bb", "F", "C"],
  tail: ["Dm"],
};
/** Two-bar melodies, as beat and note: the second bar answers the first. */
const MOTIFS: Partial<Record<Section["kind"], Array<Array<[number, string]>>>> = {
  intro: [
    [
      [0, "A5"],
      [1.5, "D6"],
      [3, "C6"],
    ],
    [[1, "F5"]],
  ],
  breakdown: [
    [
      [0, "D6"],
      [1.5, "F6"],
      [3, "E6"],
    ],
    [
      [0.5, "C6"],
      [2, "G5"],
    ],
  ],
  tail: [
    [
      [0, "D6"],
      [0.75, "A6"],
      [1.5, "F6"],
    ],
  ],
};

const midi = (note: string) => Math.round(69 + 12 * Math.log2(hz(note) / 440));

/** In D minor, four beats to the bar. */
export function composeScore({ bpm, sections, energy = "driving" }: Arrangement): Track {
  const beat = 60 / bpm;
  const barLength = beat * 4;
  const drummed = energy === "driving";
  let next = 1;
  const parts = sections.map((s) => {
    const first = next;
    next += s.bars;
    return { ...s, first, last: next - 1 };
  });
  const bars = parts.flatMap((p) =>
    Array.from({ length: p.bars }, (_, i) => {
      const order = PROGRESSIONS[p.kind];
      return { n: p.first + i, i, kind: p.kind, chord: CHORDS[order[i % order.length]] };
    }),
  );
  const seconds = bars.length * barLength;
  const drums = new Track(seconds);
  const low = new Track(seconds);
  const music = new Track(seconds);
  const wet = new Track(seconds);
  const bar = (n: number, b = 0) => (n - 1) * barLength + b * beat;
  const moving = bars.filter((b) => b.kind === "groove" || b.kind === "full");

  for (const { n, kind, chord } of bars) {
    const quiet = kind === "intro" || kind === "breakdown" || kind === "tail";
    if (n < bars.length) pad(music, bar(n), barLength, chord.notes, quiet ? 0.42 : 0.3, quiet ? 0.7 : 1.2);
  }

  for (const { n, kind, chord } of moving) {
    const { root, notes } = chord;
    const full = kind === "full";
    if (drummed)
      for (let b = 0; b < 4; b++) {
        kick(drums, bar(n, b), b === 0 ? 0.95 : 0.82);
        hat(drums, bar(n, b + 0.5), 0.3, true);
        if (b % 2 === 1) clap(drums, bar(n, b), full ? 0.62 : 0.4);
        if (full)
          for (const s of [0, 0.25, 0.75])
            hat(drums, bar(n, b + s), 0.13 + 0.05 * (s === 0 ? 1 : 0), false, s === 0.25 ? -0.3 : 0.3);
      }
    const bassline: Array<[number, number, number]> = drummed
      ? [
          [0.5, 0.45, 0],
          [1.5, 0.45, 0],
          [2.5, 0.25, 12],
          [2.75, 0.25, 0],
          [3.5, 0.45, full ? 7 : 0],
        ]
      : [[0, 3.6, 0]];
    for (const [at, length, up] of bassline)
      bass(low, bar(n, at), length * beat, midi(root) + up, drummed ? 0.5 : 0.36, full && drummed ? 900 : 480);
    for (let s = 0; s < 16; s++) {
      const pattern = [0, 2, 1, 3, 2, 1, 3, 2];
      if ((!full || !drummed) && s % 2 === 1) continue;
      const note = midi(notes[pattern[s % 8]]) + (s % 8 === 3 ? 24 : 12);
      pluck(wet, bar(n, s / 4), note, 0.13 + (s % 4 === 0 ? 0.05 : 0), Math.sin(s * 1.7) * 0.6, full ? 1 : 0.55);
    }
  }
  // A drum fill into each cut, so the change is heard coming.
  if (drummed)
    for (const p of parts)
      if (p.bars > 0 && (p.kind === "groove" || p.kind === "full"))
        for (const b of [3.25, 3.5, 3.75]) clap(drums, bar(p.last, b), 0.3 + (b - 3.25) * 0.4);

  for (const { n, i, kind } of bars) {
    const motif = MOTIFS[kind];
    if (!motif || (kind === "tail" && i > 0)) continue;
    for (const [b, note] of motif[i % motif.length]) bell(wet, bar(n, b), note, 0.2, Math.sin(n * 3 + b) * 0.5);
  }

  const soft = drummed ? 1 : 0.35;
  const hit = impact(3);
  for (const p of parts) {
    if (p.kind === "intro") music.mix(riser(p.bars * barLength), 0.42 * soft, bar(p.first));
    if (p.kind === "breakdown") music.mix(riser(barLength), 0.62 * soft, bar(p.last));
  }
  for (const p of parts) {
    const gain = { intro: 0, groove: 0.75, breakdown: 0, full: 0.95, tail: 0.9 }[p.kind];
    if (gain && p.bars > 0) low.mix(hit, gain * soft, bar(p.first));
  }
  for (const p of parts) if (p.kind === "tail") music.mix(shimmer(3, "logo"), 0.5, bar(p.first));

  // The pads and echoes breathe around the kick.
  const pump = new Float32Array(music.length).fill(1);
  if (drummed)
    for (const at of moving.flatMap(({ n }) => [0, 1, 2, 3].map((b) => bar(n, b)))) {
      const from = Math.round(at * RATE);
      for (let i = 0; i < 0.3 * RATE && from + i < pump.length; i++)
        pump[from + i] = Math.min(pump[from + i], 0.35 + 0.65 * Math.min(1, i / (0.26 * RATE)) ** 1.4);
    }
  wet.mix(echo(wet, beat * 0.75, 0.38), 0.55);
  const space = new Track(seconds).mix(music, 0.35).mix(wet, 0.5).mix(drums, 0.06);
  music.mix(wet).mix(reverb(space, 2.6, 0.32), 0.6);
  for (const ch of [music.left, music.right]) for (let i = 0; i < ch.length; i++) ch[i] *= pump[i];

  const out = new Track(seconds).mix(music, 0.95).mix(low, 0.9).mix(drums, 0.8);
  return master(out, 0.62).map((v, t) => v * Math.min(1, (seconds - t) / 0.9));
}
