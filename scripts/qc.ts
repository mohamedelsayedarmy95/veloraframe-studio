/**
 * Checks a finished video: black or frozen stretches, missing sound, loudness and true peak.
 * Exits with 1 when something is wrong.
 *
 * Usage: pnpm qc <file.mp4> [more files]
 */
import path from "node:path";
import { checkFilm, problems } from "./lib/film-check";

const files = process.argv.slice(2);
if (!files.length) {
  console.error("usage: pnpm qc <file.mp4> [more files]");
  process.exit(2);
}
let failed = false;
for (const file of files) {
  try {
    const r = checkFilm(path.resolve(file));
    const sound = r.sound ? `${r.sound.lufs.toFixed(1)} LUFS, peak ${r.sound.peakDb.toFixed(1)} dBTP` : "silent";
    console.log(`${file}: ${r.width}×${r.height}, ${r.fps.toFixed(2)} fps, ${r.seconds.toFixed(1)} s, ${sound}`);
    const found = problems(r);
    for (const p of found) console.log(`  ✗ ${p}`);
    if (!found.length) console.log("  ✓ no problems found");
    failed ||= found.length > 0;
  } catch (e) {
    console.log(`${file}\n  ✗ ${(e as Error).message}`);
    failed = true;
  }
}
process.exit(failed ? 1 : 0);
