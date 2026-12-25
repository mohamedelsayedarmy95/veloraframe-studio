/**
 * Analyses a music track once and stores tempo, downbeat, onsets and band envelopes as JSON, which a
 * FilmSpec carries as `audio.music.analysis`. Nothing leaves the machine.
 *
 * Usage: pnpm audio:analyze <file> [--out file.analysis.json] [--bpm 120] [--meter 4]
 *        pnpm audio:analyze <file> --info      prints length and loudness only (voice, effects)
 */
import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { analyzeSamples } from "../src/audio/analysis";
import { decodeMono, loudness } from "./lib/audio-files";

const args = process.argv.slice(2);
const value = (name: string) => (args.includes(name) ? args[args.indexOf(name) + 1] : undefined);
const file = args[0];
if (!file || file.startsWith("--")) {
  console.error("usage: pnpm audio:analyze <file> [--out file.json] [--bpm 120] [--meter 4] [--info]");
  process.exit(2);
}
const input = path.resolve(file);
if (!fs.existsSync(input)) {
  console.error(`No such file: ${input}`);
  process.exit(2);
}

const RATE = 44100;
const samples = decodeMono(input, RATE);
const { lufs, peakDb } = loudness(input);
console.log(
  `${path.basename(input)}: ${(samples.length / RATE).toFixed(3)} s, ${lufs.toFixed(1)} LUFS, true peak ${peakDb.toFixed(1)} dBTP`,
);
if (!args.includes("--info")) {
  const analysis = analyzeSamples(samples, RATE, {
    source: path.basename(input),
    sha256: createHash("sha256").update(fs.readFileSync(input)).digest("hex"),
    bpm: value("--bpm") ? Number(value("--bpm")) : undefined,
    beatsPerBar: value("--meter") ? Number(value("--meter")) : undefined,
  });
  const out = path.resolve(value("--out") ?? `${input.replace(/\.[^.]+$/, "")}.analysis.json`);
  fs.writeFileSync(out, `${JSON.stringify(analysis)}\n`);
  const { bpm, offset, beatsPerBar, confidence } = analysis.tempo;
  console.log(
    `tempo ${bpm} BPM (${beatsPerBar}/4), first downbeat ${offset} s, confidence ${confidence}, ${analysis.onsets.length} onsets`,
  );
  if (confidence < 0.3) console.log("Low confidence: check the grid by ear, or pass --bpm.");
  console.log(`→ ${path.relative(process.cwd(), out)} (${(fs.statSync(out).size / 1024).toFixed(0)} KB)`);
}
