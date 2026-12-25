import { spawnSync } from "node:child_process";
import fs from "node:fs";
import { rng } from "../../src/engine/time/rng";

/** Small ffmpeg helpers for local audio tools. ffmpeg must be on PATH. */

function ffmpeg(args: string[]) {
  const r = spawnSync("ffmpeg", ["-hide_banner", "-nostdin", ...args], { maxBuffer: 1 << 30 });
  if (r.error) throw new Error("ffmpeg was not found on PATH.", { cause: r.error });
  if (r.status !== 0) throw new Error(`ffmpeg failed: ${r.stderr.toString().trim().split("\n").slice(-3).join(" ")}`);
  return r;
}

/** Decodes any audio file to mono 32-bit float samples. */
export function decodeMono(file: string, rate: number): Float32Array {
  const { stdout } = ffmpeg(["-v", "error", "-i", file, "-vn", "-ac", "1", "-ar", String(rate), "-f", "f32le", "-"]);
  return new Float32Array(stdout.buffer.slice(stdout.byteOffset, stdout.byteOffset + (stdout.length & ~3)));
}

/** Integrated loudness (LUFS) and true peak (dBTP) by EBU R128. */
export function loudness(file: string): { lufs: number; peakDb: number } {
  const text = ffmpeg(["-i", file, "-vn", "-af", "ebur128=peak=true", "-f", "null", "-"]).stderr.toString();
  const last = (re: RegExp) => Number([...text.matchAll(re)].at(-1)?.[1] ?? NaN);
  return { lufs: last(/I:\s+(-?[\d.]+|-inf) LUFS/g), peakDb: last(/Peak:\s+(-?[\d.]+|-inf) dBFS/g) };
}

/** Narration clean-up: 48 kHz, rumble removed, a little presence, even level at about -16 LUFS. */
export function normalizeSpeech(input: string, output: string) {
  ffmpeg([
    "-v",
    "error",
    "-y",
    "-i",
    input,
    "-af",
    "highpass=f=75,equalizer=f=3200:t=q:w=1.1:g=2.5,acompressor=threshold=-20dB:ratio=2.5:attack=8:release=140,loudnorm=I=-16:TP=-2:LRA=7,aresample=48000",
    "-ac",
    "2",
    "-c:a",
    "pcm_s16le",
    "-fflags",
    "+bitexact",
    "-map_metadata",
    "-1",
    output,
  ]);
}

/**
 * Sets a finished mix to a loudness with one constant gain, so its dynamics stay as mixed. A limiter
 * working on an oversampled signal catches the peaks that would pass `peakDb`. Silence stays silent.
 */
export function normalizeProgram(input: string, output: string, target: { lufs: number; peakDb: number }) {
  const { lufs } = loudness(input);
  const gain = lufs > -60 ? Math.min(18, target.lufs - lufs) : 0;
  // Encoding to AAC adds a little to the peaks: leave room for it.
  const ceiling = 10 ** ((target.peakDb - 0.5) / 20);
  const filter = `volume=${gain.toFixed(2)}dB,aresample=192000,alimiter=limit=${ceiling.toFixed(4)}:attack=4:release=60:level=disabled:latency=1,aresample=48000`;
  ffmpeg(["-v", "error", "-y", "-i", input, "-af", filter, "-c:a", "pcm_s24le", output]);
}

/** Writes interleaved stereo float samples as a 16-bit WAV with triangular dither. */
export function writeWav(file: string, interleaved: Float32Array, rate: number) {
  const noise = rng(1, "dither");
  const data = Buffer.alloc(44 + interleaved.length * 2);
  data.write("RIFF", 0);
  data.writeUInt32LE(36 + interleaved.length * 2, 4);
  data.write("WAVEfmt ", 8);
  data.writeUInt32LE(16, 16);
  data.writeUInt16LE(1, 20);
  data.writeUInt16LE(2, 22);
  data.writeUInt32LE(rate, 24);
  data.writeUInt32LE(rate * 4, 28);
  data.writeUInt16LE(4, 32);
  data.writeUInt16LE(16, 34);
  data.write("data", 36);
  data.writeUInt32LE(interleaved.length * 2, 40);
  for (let i = 0; i < interleaved.length; i++) {
    const v = Math.round(interleaved[i] * 32767 + noise() - noise());
    data.writeInt16LE(Math.max(-32768, Math.min(32767, v)), 44 + i * 2);
  }
  fs.writeFileSync(file, data);
}
