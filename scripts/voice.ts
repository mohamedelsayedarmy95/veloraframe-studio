/**
 * Voice-over from an installed Windows voice, offline: no text leaves the machine. Good for timing
 * and drafts; replace the files with a recorded narrator for a final film and keep the same ids.
 *
 * Usage: pnpm voice <lines.json> [--voice ar-EG] [--rate 1.0]
 *   lines.json: { "name": "showcase", "lines": [{ "id": "intro", "text": "..." }] }
 *   → public/engine-audio/voice/<name>-<id>.wav and src/films/<name>.voice.json (lengths + captions)
 */
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { z } from "zod";
import type { CaptionCue, CaptionWord } from "../src/audio/captions";
import { decodeMono, normalizeSpeech } from "./lib/audio-files";
import { ROOT } from "./lib/remotion";

const args = process.argv.slice(2);
const value = (name: string, fallback: string) => (args.includes(name) ? args[args.indexOf(name) + 1] : fallback);
if (!args[0] || args[0].startsWith("--")) {
  console.error("usage: pnpm voice <lines.json> [--voice ar-EG] [--rate 1.0]");
  process.exit(2);
}
if (process.platform !== "win32") throw new Error("pnpm voice uses the voices installed with Windows.");

const kebab = z.string().regex(/^[a-z0-9-]+$/);
const input = z
  .object({ name: kebab, lines: z.array(z.object({ id: kebab, text: z.string().min(1) })).min(1) })
  .parse(JSON.parse(fs.readFileSync(args[0], "utf8")));
interface Boundary {
  start: number;
  from: number;
  to: number;
}

/** Voice-reported words → cues that break at sentence ends and carry the original punctuation. */
function toCues(text: string, marks: Boundary[], length: number): CaptionCue[] {
  const words = marks.map((m, i): CaptionWord => {
    let to = m.to + 1;
    while (to < text.length && !/\s/.test(text[to])) to++;
    const spoken = m.start + 0.18 + 0.085 * (m.to - m.from + 1);
    return { text: text.slice(m.from, to), start: m.start, end: Math.min(marks[i + 1]?.start ?? length, spoken) };
  });
  const cues: CaptionCue[] = [];
  let open: CaptionWord[] = [];
  for (const [i, w] of words.entries()) {
    open.push(w);
    if (i === words.length - 1 || /[.!?؟،:؛]$/.test(w.text)) {
      cues.push({ text: open.map((o) => o.text).join(" "), start: open[0].start, end: w.end, words: open });
      open = [];
    }
  }
  return cues;
}

const work = fs.mkdtempSync(path.join(os.tmpdir(), "velora-voice-"));
try {
  const list = path.join(work, "lines.json");
  fs.writeFileSync(list, JSON.stringify(input.lines));
  const voice = execFileSync(
    "powershell.exe",
    [
      "-NoProfile",
      "-ExecutionPolicy",
      "Bypass",
      "-File",
      path.join(ROOT, "scripts", "voice-offline.ps1"),
      "-Lines",
      list,
      "-Out",
      work,
      "-Voice",
      value("--voice", "ar-EG"),
      "-Rate",
      value("--rate", "1.0"),
    ],
    { encoding: "utf8" },
  ).trim();
  const outDir = path.join(ROOT, "public", "engine-audio", "voice");
  fs.mkdirSync(outDir, { recursive: true });
  const result: Record<string, { src: string; length: number; captions: CaptionCue[] }> = {};
  for (const line of input.lines) {
    const file = `${input.name}-${line.id}.wav`;
    normalizeSpeech(path.join(work, `${line.id}.wav`), path.join(outDir, file));
    const length = decodeMono(path.join(outDir, file), 48000).length / 48000;
    const marks = JSON.parse(fs.readFileSync(path.join(work, `${line.id}.words.json`), "utf8")) as Boundary[];
    result[line.id] = {
      src: `engine-audio/voice/${file}`,
      length: Math.round(length * 1000) / 1000,
      captions: toCues(line.text, marks, length),
    };
    console.log(`${file}  ${length.toFixed(2)} s  ${marks.length} words`);
  }
  const out = path.join(ROOT, "src", "films", `${input.name}.voice.json`);
  fs.writeFileSync(out, `${JSON.stringify(result, null, 1)}\n`);
  console.log(`${voice} → ${path.relative(ROOT, out)}`);
} finally {
  fs.rmSync(work, { recursive: true, force: true });
}
