import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { analyzePicture, type Correction, type PictureStats, type Pixels } from "../../src/engine/pictures/analyze";

/** Reading and preparing photographs with ffmpeg. Nothing leaves the machine and originals are never changed. */

export const PICTURE_TYPES = [".jpg", ".jpeg", ".png", ".webp", ".avif", ".heic", ".tif", ".tiff", ".bmp"];

function run(tool: "ffmpeg" | "ffprobe", args: string[], file: string) {
  const r = spawnSync(tool, args, { maxBuffer: 1 << 30, windowsHide: true });
  if (r.error) throw new Error(`${tool} was not found on PATH.`, { cause: r.error });
  if (r.status !== 0)
    throw new Error(`${path.basename(file)} cannot be read: ${r.stderr.toString().trim().split("\n").at(-1)}`);
  return r.stdout;
}

export interface PictureFile {
  file: string;
  /** Size as seen, after the camera's rotation is applied. */
  width: number;
  height: number;
  /** When it was taken, as written by the camera ("2024:05:06 07:08:09"). */
  taken?: string;
  stats: PictureStats;
}

export function readPicture(file: string): PictureFile {
  // Camera rotation is a property of the decoded frame, so the header size alone is not enough.
  const probe = JSON.parse(
    run("ffprobe", ["-v", "error", "-select_streams", "v:0", "-show_frames", "-of", "json", file], file).toString(),
  ) as {
    frames?: Array<{
      width: number;
      height: number;
      tags?: Record<string, string>;
      side_data_list?: Array<{ rotation?: number }>;
    }>;
  };
  const frame = probe.frames?.[0];
  if (!frame) throw new Error(`${path.basename(file)} holds no picture.`);
  const rotation = frame.side_data_list?.find((d) => d.rotation !== undefined)?.rotation ?? 0;
  const turned = Math.abs(rotation % 180) === 90;
  const [width, height] = turned ? [frame.height, frame.width] : [frame.width, frame.height];
  const taken = Object.entries(frame.tags ?? {}).find(([k]) => k.endsWith("DateTimeOriginal"))?.[1];

  const scale = Math.min(1, 512 / Math.max(width, height));
  const [w, h] = [Math.max(16, Math.round(width * scale)), Math.max(16, Math.round(height * scale))];
  const filter = `scale=${w}:${h}:flags=area,format=rgb24`;
  const raw = run("ffmpeg", ["-v", "error", "-i", file, "-frames:v", "1", "-vf", filter, "-f", "rawvideo", "-"], file);
  if (raw.length !== w * h * 3) throw new Error(`${path.basename(file)} did not decode completely.`);
  const pixels: Pixels = { width: w, height: h, rgb: raw };
  return { file, width, height, taken, stats: analyzePicture(pixels) };
}

/** Longest side a picture needs for a slow zoom in a 1080p film. */
const LONGEST = 3200;
/** Smaller pictures are enlarged with a clean filter and a little sharpening instead of on the graphics card. */
const SHORTEST = 1600;

/** Writes the film's own copy: upright, matched in colour, sized for the frame and without camera metadata. */
export function preparePicture(picture: PictureFile, output: string, { gain, gamma }: Correction) {
  const long = Math.max(picture.width, picture.height);
  const scale = long > LONGEST ? LONGEST / long : long < SHORTEST ? Math.min(2, SHORTEST / long) : 1;
  const even = (v: number) => 2 * Math.round((v * scale) / 2);
  const curve = (k: number) => `'clip(255*${k}*pow(val/255,${gamma}),0,255)'`;
  const filters = [
    "format=gbrp",
    ...(scale === 1 ? [] : [`scale=${even(picture.width)}:${even(picture.height)}:flags=lanczos+accurate_rnd`]),
    ...(scale > 1 ? ["cas=0.35"] : []),
    `lutrgb=r=${curve(gain[0])}:g=${curve(gain[1])}:b=${curve(gain[2])}`,
  ];
  write(picture.file, output, filters);
}

/** A strongly blurred, darkened copy, to stand behind a picture that does not fill the frame. */
export function softPicture(prepared: string, output: string) {
  write(prepared, output, ["scale=480:-2:flags=area", "gblur=sigma=22", "eq=brightness=-0.1:saturation=1.1"]);
}

function write(input: string, output: string, filters: string[]) {
  fs.mkdirSync(path.dirname(output), { recursive: true });
  run(
    "ffmpeg",
    [
      ...["-y", "-v", "error", "-i", input, "-frames:v", "1", "-update", "1"],
      ...["-vf", [...filters, "format=yuvj444p"].join(","), "-map_metadata", "-1", "-q:v", "2", output],
    ],
    input,
  );
}
