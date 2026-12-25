/**
 * Writes the engine's own score and sound-design kit. Original material, synthesized locally, so
 * films can use it without a licence. The same code always writes the same files.
 *
 * Usage: pnpm score      → public/engine-audio/{showcase,whoosh,impact,riser,tick,shimmer}.wav
 */
import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { analyzeSamples } from "../src/audio/analysis";
import { decodeMono, loudness, writeWav } from "./lib/audio-files";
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
  tick,
  Track,
  whoosh,
} from "./lib/synth";

const BPM = 120;
const BEAT = 60 / BPM;
const BAR = BEAT * 4;
const BARS = 15;

/** Thirty seconds in D minor: intro, first groove, breakdown, full groove, tail. */
function showcase(): Track {
  const seconds = BARS * BAR;
  const drums = new Track(seconds);
  const low = new Track(seconds);
  const music = new Track(seconds);
  const wet = new Track(seconds);
  const bar = (n: number, beat = 0) => (n - 1) * BAR + beat * BEAT;

  const chords: Record<string, { root: string; notes: string[] }> = {
    Dm: { root: "D2", notes: ["D3", "A3", "F4", "C5"] },
    Bb: { root: "A#1", notes: ["D3", "A#3", "F4", "A4"] },
    F: { root: "F2", notes: ["C3", "A3", "F4", "G4"] },
    C: { root: "C2", notes: ["E3", "G3", "D4", "C5"] },
  };
  const progression = ["Dm", "Dm", "Dm", "Bb", "F", "C", "Bb", "C", "Dm", "Bb", "F", "C", "Dm", "Dm", "Dm"];
  progression.forEach((name, i) => {
    const n = i + 1;
    const quiet = n <= 2 || n === 7 || n === 8 || n >= 14;
    if (n < 15) pad(music, bar(n), BAR, chords[name].notes, quiet ? 0.42 : 0.3, quiet ? 0.7 : 1.2);
  });

  // Grooves: bars 3 to 6, then 9 to 13 with everything in.
  for (const [from, to, full] of [
    [3, 6, false],
    [9, 13, true],
  ] as const) {
    for (let n = from; n <= to; n++) {
      const { root, notes } = chords[progression[n - 1]];
      for (let b = 0; b < 4; b++) {
        kick(drums, bar(n, b), b === 0 ? 0.95 : 0.82);
        hat(drums, bar(n, b + 0.5), 0.3, true);
        if (b % 2 === 1) clap(drums, bar(n, b), full ? 0.62 : 0.4);
        if (full)
          for (const s of [0, 0.25, 0.75])
            hat(drums, bar(n, b + s), 0.13 + 0.05 * (s === 0 ? 1 : 0), false, s === 0.25 ? -0.3 : 0.3);
      }
      const bassline: Array<[number, number, number]> = [
        [0.5, 0.45, 0],
        [1.5, 0.45, 0],
        [2.5, 0.25, 12],
        [2.75, 0.25, 0],
        [3.5, 0.45, full ? 7 : 0],
      ];
      for (const [at, length, up] of bassline)
        bass(low, bar(n, at), length * BEAT, midi(root) + up, 0.5, full ? 900 : 480);
      for (let s = 0; s < 16; s++) {
        const pattern = [0, 2, 1, 3, 2, 1, 3, 2];
        if (!full && s % 2 === 1) continue;
        const note = midi(notes[pattern[s % 8]]) + (s % 8 === 3 ? 24 : 12);
        pluck(wet, bar(n, s / 4), note, 0.13 + (s % 4 === 0 ? 0.05 : 0), Math.sin(s * 1.7) * 0.6, full ? 1 : 0.55);
      }
    }
  }
  // A drum fill into each cut, so the change is heard coming.
  for (const n of [6, 13]) for (const b of [3.25, 3.5, 3.75]) clap(drums, bar(n, b), 0.3 + (b - 3.25) * 0.4);

  // The motif, first alone, then answered at the end.
  const motif: Array<[number, number, string]> = [
    [1, 0, "A5"],
    [1, 1.5, "D6"],
    [1, 3, "C6"],
    [2, 1, "F5"],
    [7, 0, "D6"],
    [7, 1.5, "F6"],
    [7, 3, "E6"],
    [8, 0.5, "C6"],
    [8, 2, "G5"],
    [14, 0, "D6"],
    [14, 0.75, "A6"],
    [14, 1.5, "F6"],
  ];
  for (const [n, b, note] of motif) bell(wet, bar(n, b), note, 0.2, Math.sin(n * 3 + b) * 0.5);

  const hit = impact(3);
  music.mix(riser(2 * BAR), 0.42, bar(1)).mix(riser(BAR), 0.62, bar(8));
  for (const [n, gain] of [
    [3, 0.75],
    [9, 0.95],
    [14, 0.9],
  ] as const)
    low.mix(hit, gain, bar(n));
  music.mix(shimmer(3, "logo"), 0.5, bar(14));

  // The pads and echoes breathe around the kick.
  const kicks = [3, 4, 5, 6, 9, 10, 11, 12, 13].flatMap((n) => [0, 1, 2, 3].map((b) => bar(n, b)));
  const pump = new Float32Array(music.length).fill(1);
  for (const at of kicks) {
    const from = Math.round(at * RATE);
    for (let i = 0; i < 0.3 * RATE && from + i < pump.length; i++)
      pump[from + i] = Math.min(pump[from + i], 0.35 + 0.65 * Math.min(1, i / (0.26 * RATE)) ** 1.4);
  }
  wet.mix(echo(wet, BEAT * 0.75, 0.38), 0.55);
  const space = new Track(seconds).mix(music, 0.35).mix(wet, 0.5).mix(drums, 0.06);
  music.mix(wet).mix(reverb(space, 2.6, 0.32), 0.6);
  for (const ch of [music.left, music.right]) for (let i = 0; i < ch.length; i++) ch[i] *= pump[i];

  const out = new Track(seconds).mix(music, 0.95).mix(low, 0.9).mix(drums, 0.8);
  return master(out, 0.62).map((v, t) => v * Math.min(1, (seconds - t) / 0.9));
}

function midi(note: string): number {
  return Math.round(69 + 12 * Math.log2(hz(note) / 440));
}

const dir = path.resolve("public/engine-audio");
fs.mkdirSync(dir, { recursive: true });
const kit: Record<string, () => Track> = {
  showcase,
  whoosh: () => whoosh(),
  impact: () => impact(),
  riser: () => riser(2),
  tick: () => tick(),
  shimmer: () => shimmer(),
};
for (const [name, make] of Object.entries(kit)) {
  const file = path.join(dir, `${name}.wav`);
  const track = make();
  // Effects leave headroom: a film sets their level against the music, never against clipping.
  if (name !== "showcase") {
    const top = Math.max(...[track.left, track.right].map((ch) => ch.reduce((m, v) => Math.max(m, Math.abs(v)), 0)));
    track.map((v) => (v / top) * 0.7);
  }
  writeWav(file, track.interleaved(), RATE);
  const { lufs, peakDb } = loudness(file);
  console.log(`${name}.wav  ${track.seconds.toFixed(2)} s  ${lufs.toFixed(1)} LUFS  peak ${peakDb.toFixed(1)} dBTP`);
}

// The showcase's analysis is data the film imports, so it is written next to the film, not the audio.
const score = path.join(dir, "showcase.wav");
const analysis = analyzeSamples(decodeMono(score, 44100), 44100, {
  source: "showcase.wav",
  sha256: createHash("sha256").update(fs.readFileSync(score)).digest("hex"),
});
fs.writeFileSync("src/films/showcase.analysis.json", `${JSON.stringify(analysis)}\n`);
console.log(
  `tempo ${analysis.tempo.bpm} BPM, downbeat ${analysis.tempo.offset} s, confidence ${analysis.tempo.confidence}, ${analysis.onsets.length} onsets`,
);
