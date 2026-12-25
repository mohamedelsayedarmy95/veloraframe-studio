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
import { composeScore } from "./lib/score";
import { impact, RATE, riser, shimmer, tick, type Track, whoosh } from "./lib/synth";

/** Thirty seconds: intro, first groove, breakdown, full groove, tail. */
const showcase = () =>
  composeScore({
    bpm: 120,
    sections: [
      { kind: "intro", bars: 2 },
      { kind: "groove", bars: 4 },
      { kind: "breakdown", bars: 2 },
      { kind: "full", bars: 5 },
      { kind: "tail", bars: 2 },
    ],
  });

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
