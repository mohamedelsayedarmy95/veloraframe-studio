import { spawnSync } from "node:child_process";
import { loudness } from "./audio-files";

/** Technical checks on a finished video, made on the file itself. */

export interface FilmReport {
  width: number;
  height: number;
  fps: number;
  seconds: number;
  /** Stretches in seconds, as [start, length]. */
  black: Array<[number, number]>;
  frozen: Array<[number, number]>;
  silent: Array<[number, number]>;
  sound: { lufs: number; peakDb: number } | null;
}

/** Loudness that streaming and social platforms play without turning it down much. */
export const TARGET = { lufs: -14, peakDb: -1.5 };

/** Reads `<name>_start: 1.2` and `<name>_duration: 3` pairs out of an ffmpeg log. */
export function stretches(log: string, name: string): Array<[number, number]> {
  const all = (key: string) =>
    [...log.matchAll(new RegExp(`${name}_${key}:\\s*(-?[\\d.]+)`, "g"))].map((m) => Number(m[1]));
  const lengths = all("duration");
  return all("start").map((at, i) => [Math.max(0, at), lengths[i] ?? Infinity]);
}

export function checkFilm(file: string): FilmReport {
  const probe = spawnSync(
    "ffprobe",
    [
      "-v",
      "error",
      "-show_entries",
      "format=duration:stream=codec_type,width,height,avg_frame_rate",
      "-of",
      "json",
      file,
    ],
    { encoding: "utf8", windowsHide: true },
  );
  if (probe.error) throw new Error("ffprobe was not found on PATH.", { cause: probe.error });
  if (probe.status !== 0) throw new Error(`Cannot read ${file}: ${probe.stderr.trim()}`);
  const info = JSON.parse(probe.stdout) as {
    format: { duration: string };
    streams: Array<{ codec_type: string; width: number; height: number; avg_frame_rate: string }>;
  };
  const video = info.streams.find((s) => s.codec_type === "video");
  if (!video) throw new Error(`${file} has no picture.`);
  const hasSound = info.streams.some((s) => s.codec_type === "audio");
  const pass = spawnSync(
    "ffmpeg",
    [
      ...["-hide_banner", "-nostdin", "-i", file],
      ...["-vf", "scale=320:-2,blackdetect=d=0.4:pix_th=0.06,freezedetect=n=-62dB:d=0.8"],
      ...(hasSound ? ["-af", "silencedetect=n=-55dB:d=1"] : []),
      ...["-f", "null", "-"],
    ],
    { encoding: "utf8", windowsHide: true, maxBuffer: 1 << 28 },
  );
  if (pass.status !== 0) throw new Error(`${file} does not decode to the end.`);
  const [n, d] = video.avg_frame_rate.split("/").map(Number);
  return {
    width: video.width,
    height: video.height,
    fps: n / d,
    seconds: Number(info.format.duration),
    black: stretches(pass.stderr, "black"),
    frozen: stretches(pass.stderr, "freeze"),
    silent: stretches(pass.stderr, "silence"),
    sound: hasSound ? loudness(file) : null,
  };
}

/** What a viewer would notice, in words. An empty list is a pass. */
export function problems(r: FilmReport): string[] {
  const out: string[] = [];
  const at = ([from, length]: [number, number]) =>
    `from ${from.toFixed(1)} s for ${Number.isFinite(length) ? `${length.toFixed(1)} s` : "the rest of the film"}`;
  // A film may open and close on black; in the middle it is a missing picture.
  for (const s of r.black) if (s[0] > 0.1 && s[0] + s[1] < r.seconds - 0.15) out.push(`black picture ${at(s)}`);
  for (const s of r.frozen) out.push(`the picture stands still ${at(s)}`);
  for (const s of r.silent) if (s[0] + s[1] < r.seconds - 0.5) out.push(`no sound ${at(s)}`);
  if (!r.sound) out.push("no sound track");
  else {
    if (!(Math.abs(r.sound.lufs - TARGET.lufs) <= 1))
      out.push(`loudness ${r.sound.lufs.toFixed(1)} LUFS, expected ${TARGET.lufs} ± 1`);
    if (r.sound.peakDb > -1) out.push(`true peak ${r.sound.peakDb.toFixed(1)} dBTP, expected at most -1`);
  }
  return out;
}
