/**
 * Fast review render: reduced size, every second frame, with sound, and no motion blur unless asked for (`--blur`).
 * For checking timing and choreography, never for delivery.
 *
 * Usage: pnpm preview <compositionId> [--scale 0.5] [--every 2] [--from 0] [--to 300] [--blur] [--out out/preview]
 */
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { renderMedia } from "@remotion/renderer";
import { bundleProject, loadComposition, ROOT, type GlBackend } from "./lib/remotion";

const args = process.argv.slice(2);
const value = (name: string) => (args.includes(name) ? args[args.indexOf(name) + 1] : undefined);
const id = args[0];
if (!id || id.startsWith("--")) {
  console.error(
    "usage: pnpm preview <compositionId> [--scale 0.5] [--every 2] [--from 0] [--to 300] [--blur] [--out out/preview]",
  );
  process.exit(2);
}
const gl = (value("--gl") ?? "angle") as GlBackend;

async function main() {
  const serveUrl = await bundleProject();
  const composition = await loadComposition(serveUrl, id, gl);
  const from = Number(value("--from") ?? 0);
  const to = Math.min(composition.durationInFrames, Number(value("--to") ?? composition.durationInFrames)) - 1;
  const everyNthFrame = Number(value("--every") ?? 2);
  const outDir = path.resolve(ROOT, value("--out") ?? path.join("out", "preview"));
  fs.mkdirSync(outDir, { recursive: true });
  const output = path.join(outDir, `${id}.mp4`);
  const picture = path.join(outDir, `.${id}.picture.mp4`);
  const sound = path.join(outDir, `.${id}.sound.wav`);
  const started = Date.now();
  let shown = 0;
  const common = {
    serveUrl,
    frameRange: [from, to] as [number, number],
    chromiumOptions: { gl },
    onBrowserLog: (log: { type: string; text: string }) => {
      if (log.type === "error") console.error(`browser: ${log.text}`);
    },
  };
  // Remotion renders with the props resolved on the composition; `inputProps` alone would be ignored.
  const withProps = (extra: object) => ({ ...composition, props: { ...composition.props, ...extra } });
  try {
    // Remotion misplaces trimmed sound when frames are skipped, so the sound is mixed on its own at
    // the full frame rate.
    await renderMedia({
      ...common,
      codec: "wav",
      outputLocation: sound,
      composition: withProps({ soundOnly: true }),
      concurrency: 2,
    });
    await renderMedia({
      ...common,
      codec: "h264",
      outputLocation: picture,
      composition: withProps({ draft: !args.includes("--blur") }),
      muted: true,
      crf: 20,
      imageFormat: "jpeg",
      jpegQuality: 92,
      pixelFormat: "yuv420p",
      colorSpace: "bt709",
      scale: Number(value("--scale") ?? 0.5),
      everyNthFrame,
      concurrency: 2,
      onProgress: ({ progress }) => {
        if (progress - shown >= 0.25) console.log(`${Math.round((shown = progress) * 100)}%`);
      },
    });
    execFileSync("ffmpeg", [
      "-y",
      "-v",
      "error",
      "-i",
      picture,
      "-i",
      sound,
      "-c:v",
      "copy",
      "-c:a",
      "aac",
      "-b:a",
      "192k",
      "-movflags",
      "+faststart",
      output,
    ]);
  } finally {
    for (const file of [picture, sound]) fs.rmSync(file, { force: true });
  }
  const seconds = (Date.now() - started) / 1000;
  const frames = Math.ceil((to - from + 1) / everyNthFrame);
  console.log(
    `${path.relative(ROOT, output)}: ${frames} frames in ${seconds.toFixed(0)} s (${((seconds * 1000) / frames).toFixed(0)} ms each)`,
  );
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
