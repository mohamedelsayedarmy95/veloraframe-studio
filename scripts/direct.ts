/**
 * Makes a film from a folder of pictures: reads each one, matches their colours, chooses an opening
 * picture, composes shots for every frame shape and writes music to the film's length. The result is
 * a FilmSpec in JSON, to render as it is or to edit. Originals are never changed, and nothing leaves
 * the machine.
 *
 * Usage: pnpm direct <folder> --title "Summer" [--subtitle "2026"] [--outro "See you soon"]
 *          [--look keynote] [--energy driving|gentle] [--seconds 30] [--aspects 16x9,9x16,1x1] [--fps 30]
 *          [--music track.mp3] [--bpm 120] [--order date|name] [--match 0.5] [--keep-all] [--id name] [--replace]
 *
 * Near-identical and out-of-focus pictures are left out unless --keep-all is given.
 *
 * Optional files in the folder:
 *   captions.json       { "beach.jpg": "The first morning" }
 *   beach.depth.png     a depth map (white is near): beach.jpg then moves in depth
 */
import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { z } from "zod";
import { analyzeSamples } from "../src/audio/analysis";
import { compileFilm } from "../src/engine/compile/compile";
import { directFilm, withoutRepeats, type DirectedPicture, type Energy } from "../src/engine/direct/direct";
import { matchColors } from "../src/engine/pictures/analyze";
import { AspectIdSchema, type FilmSpecInput } from "../src/engine/schema/film";
import { LookIdSchema } from "../src/looks";
import { decodeMono, writeWav } from "./lib/audio-files";
import { PICTURE_TYPES, preparePicture, readPicture, softPicture } from "./lib/pictures";
import { ROOT } from "./lib/remotion";
import { composeScore } from "./lib/score";
import { RATE } from "./lib/synth";

const args = process.argv.slice(2);
const value = (name: string) => (args.includes(name) ? args[args.indexOf(name) + 1] : undefined);
const folder = args[0];
const title = value("--title");

/** Below this a picture is likely out of focus. */
const SOFT = 0.04;
const PUBLIC = path.join(ROOT, "public");
const DEPTH = /\.depth\.(png|jpe?g|webp)$/i;

const Options = z.object({
  look: LookIdSchema.default("keynote"),
  energy: z.enum(["driving", "gentle"]).default("driving"),
  aspects: z.array(AspectIdSchema).min(1),
  fps: z.coerce.number().int().min(24).max(60).default(30),
  seconds: z.coerce.number().positive().optional(),
  bpm: z.coerce.number().min(50).max(200).optional(),
  match: z.coerce.number().min(0).max(1).default(0.5),
  order: z.enum(["date", "name"]).default("date"),
  id: z.string().regex(/^[a-z0-9-]+$/, "use lowercase letters, digits and dashes"),
});

function depthOf(file: string): string | undefined {
  const { dir, name } = path.parse(file);
  return fs
    .readdirSync(dir)
    .filter((f) => DEPTH.test(f) && f.replace(DEPTH, "") === name)
    .map((f) => path.join(dir, f))[0];
}

/** The film's own folder. An earlier film there may hold edits, so it is replaced only when asked. */
function emptyFolder(dir: string) {
  if (fs.existsSync(dir)) {
    if (!fs.existsSync(path.join(dir, "film.json")) && fs.readdirSync(dir).length)
      throw new Error(`${path.relative(ROOT, dir)} exists and holds other files. Choose another --id.`);
    if (!args.includes("--replace"))
      throw new Error(`${path.relative(ROOT, dir)} holds an earlier film. Add --replace, or choose another --id.`);
    fs.rmSync(dir, { recursive: true });
  }
  fs.mkdirSync(dir, { recursive: true });
}

function main() {
  if (!folder || folder.startsWith("--") || !title)
    throw new Error('usage: pnpm direct <folder> --title "Title" (options are listed at the top of scripts/direct.ts)');
  const input = path.resolve(folder);
  if (!fs.existsSync(input) || !fs.statSync(input).isDirectory()) throw new Error(`No such folder: ${input}`);
  const o = Options.parse({
    look: value("--look"),
    energy: value("--energy"),
    aspects: (value("--aspects") ?? "16x9,9x16,1x1").split(","),
    fps: value("--fps"),
    seconds: value("--seconds"),
    bpm: value("--bpm"),
    match: value("--match"),
    order: value("--order"),
    id:
      value("--id") ??
      (path
        .basename(input)
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "") ||
        "pictures"),
  });

  const names = fs
    .readdirSync(input)
    .filter((f) => PICTURE_TYPES.includes(path.extname(f).toLowerCase()) && !DEPTH.test(f))
    .sort((a, b) => a.localeCompare(b, "en", { numeric: true }));
  if (!names.length) throw new Error(`No pictures in ${input}. Types: ${PICTURE_TYPES.join(" ")}`);
  const read = names.map((name) => ({ name, ...readPicture(path.join(input, name)) }));
  if (o.order === "date" && read.every((p) => p.taken)) read.sort((a, b) => a.taken!.localeCompare(b.taken!));
  const keepAll = args.includes("--keep-all");
  const { kept: distinct, repeats } = keepAll ? { kept: read, repeats: [] } : withoutRepeats(read);
  for (const r of repeats) console.log(`${r.name}: left out, almost the same as ${r.like}`);
  // A small set needs every picture it has.
  const sharp = distinct.filter((p) => p.stats.sharpness >= SOFT);
  const kept = keepAll || sharp.length < 6 ? distinct : sharp;
  for (const p of distinct)
    if (p.stats.sharpness < SOFT)
      console.log(`${p.name}: ${kept.includes(p) ? "looks out of focus" : "left out, it looks out of focus"}`);
  for (const p of kept) {
    if (Math.max(p.width, p.height) < 1000) console.log(`${p.name}: only ${p.width}×${p.height}, it will look soft`);
  }

  const captionsFile = path.join(input, "captions.json");
  const captions = fs.existsSync(captionsFile)
    ? z.record(z.string(), z.string().min(1)).parse(JSON.parse(fs.readFileSync(captionsFile, "utf8")))
    : {};
  for (const name of Object.keys(captions))
    if (!names.includes(name)) throw new Error(`captions.json: there is no picture named "${name}".`);

  const home = path.join(PUBLIC, "photo-films", o.id);
  emptyFolder(home);
  const url = (file: string) => path.relative(PUBLIC, file).replaceAll("\\", "/");
  const corrections = matchColors(
    kept.map((p) => p.stats),
    o.match,
  );
  const pictures = kept.map((p, i): DirectedPicture => {
    const number = String(i + 1).padStart(2, "0");
    const file = path.join(home, `${number}.jpg`);
    const soft = path.join(home, `${number}-soft.jpg`);
    preparePicture(p, file, corrections[i]);
    softPicture(file, soft);
    const map = depthOf(p.file);
    const depth = map && path.join(home, `${number}-depth${path.extname(map)}`);
    if (map && depth) fs.copyFileSync(map, depth);
    return {
      name: p.name,
      src: url(file),
      soft: url(soft),
      depth: depth && url(depth),
      width: p.width,
      height: p.height,
      stats: p.stats,
    };
  });

  // The film's grid comes from the given track, or the music is written to the film.
  let audio: FilmSpecInput["audio"];
  let bpm = o.bpm ?? (o.energy === "gentle" ? 84 : 120);
  let musicBars = Infinity;
  const music = value("--music");
  if (music) {
    const samples = decodeMono(path.resolve(music), 44100);
    const analysis = analyzeSamples(samples, 44100, {
      source: path.basename(music),
      sha256: createHash("sha256").update(fs.readFileSync(music)).digest("hex"),
      bpm: o.bpm,
    });
    if (analysis.tempo.confidence < 0.3)
      console.log("The beat of the music is unclear: check the cuts, or give --bpm.");
    const track = path.join(home, `music${path.extname(music).toLowerCase()}`);
    fs.copyFileSync(music, track);
    bpm = analysis.tempo.bpm;
    // The film starts on the track's first downbeat.
    const trim = analysis.tempo.offset;
    musicBars = Math.floor(((analysis.duration - trim) * bpm) / 60 / analysis.tempo.beatsPerBar);
    audio = { music: { src: url(track), analysis, trim, fadeOut: "2b" } };
  } else {
    audio = {
      grid: { bpm },
      music: { src: url(path.join(home, "score.wav")), license: "Original, synthesized by scripts/lib/score.ts" },
    };
  }
  const barSeconds = (60 / bpm) * 4;
  const maxBars = Math.min(musicBars, o.seconds ? Math.max(4, Math.round(o.seconds / barSeconds)) : Infinity);
  const effect = (name: string) => {
    const file = path.join(PUBLIC, "engine-audio", `${name}.wav`);
    return fs.existsSync(file) ? url(file) : undefined;
  };
  const effects = { whoosh: effect("whoosh"), shimmer: music ? effect("shimmer") : undefined };
  if (!effects.whoosh) console.log("No sound effects: run `pnpm score` once to make them.");

  const { film, sections, bars, dropped } = directFilm(pictures, {
    id: o.id,
    title: title!,
    subtitle: value("--subtitle"),
    outro: value("--outro"),
    captions,
    look: o.look,
    energy: o.energy as Energy,
    aspects: o.aspects,
    fps: o.fps,
    maxBars,
    audio,
    effects,
  });
  for (const name of dropped) console.log(`${name}: left out, the film would be too long`);
  if (!music)
    writeWav(path.join(home, "score.wav"), composeScore({ bpm, sections, energy: o.energy }).interleaved(), RATE);

  const compiled = compileFilm(film); // every mistake shows here, not in the middle of a render
  const file = path.join(home, "film.json");
  fs.writeFileSync(file, `${JSON.stringify(film, null, 2)}\n`);
  const seconds = compiled.durationInFrames / compiled.fps;
  console.log(
    `${pictures.length - dropped.length} pictures, ${film.timeline.length} scenes, ${bars} bars at ${bpm} BPM, ${seconds.toFixed(1)} s`,
  );
  const spec = path.relative(process.cwd(), file).replaceAll("\\", "/");
  console.log(`→ ${spec}`);
  for (const aspect of o.aspects) console.log(`pnpm preview ${spec} --aspect ${aspect} --final`);
}

try {
  main();
} catch (e) {
  console.error(e instanceof z.ZodError ? z.prettifyError(e) : (e as Error).message);
  process.exit(1);
}
