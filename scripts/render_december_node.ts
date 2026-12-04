/**
 * Single-bundle Remotion Node batch renderer for SaveFix December 2026 Reels (SF-09 .. SF-37).
 *
 * Bundles Vite/Webpack + `public/` ONCE via `bundleProject()`, recycles the HeadlessBrowser
 * cleanly every 6 reels with `--gl=angle`, renders `crf: 17` H.264 masters, runs FFmpeg social
 * mastering (`-map_metadata -1`, `< 50 MiB`, `+faststart`), copies into Downloads, and extracts
 * 4-scene QA strips.
 *
 * Usage:
 *   npx tsx scripts/render_december_node.ts
 *   npx tsx scripts/render_december_node.ts --only SaveFix-Dec05-MyGarageAlert SF-11
 *   npx tsx scripts/render_december_node.ts --force
 */

import { execFileSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { openBrowser, renderMedia, selectComposition, type HeadlessBrowser } from "@remotion/renderer";
import { ROOT, bundleProject } from "./lib/remotion";
import type { DecemberReelSpec } from "../src/savefix/SaveFixDecemberSeriesFilm";

const DATA_JSON = path.join(ROOT, "src", "savefix", "decemberSeriesData.json");
const OUT_BASE = path.join(ROOT, "out", "december_2026");
const OUT_MASTER_DIR = path.join(OUT_BASE, "masters");
const OUT_SOCIAL_DIR = path.join(OUT_BASE, "social");
const DOWNLOADS_DIR = "C:\\Users\\FskaLony\\Downloads\\SaveFix_December_2026_Reels";
const QA_DIR =
  "C:\\Users\\FskaLony\\.gemini\\antigravity\\brain\\6526f61d-d83e-4c30-9d93-a79ddec9f331\\scratch\\dec_qa";
const FFMPEG = "C:\\Users\\FskaLony\\AppData\\Roaming\\npm\\ffmpeg.exe";
const FFPROBE = "C:\\Users\\FskaLony\\AppData\\Roaming\\npm\\ffprobe.exe";

const MAX_SOCIAL_BYTES = 52_428_800; // Strictly < 50 MiB
const BROWSER_RECYCLE_INTERVAL = 6;

interface ManifestItem {
  compId: string;
  id: string;
  date: string;
  duration: number;
  socialBytes: number;
  master: string;
  social: string;
  qaPng: string;
}

function probeVideo(filePath: string): { duration: number; bytes: number } {
  const out = execFileSync(
    FFPROBE,
    ["-v", "error", "-show_entries", "format=duration", "-of", "default=nw=1:nk=1", filePath],
    { encoding: "utf8" },
  ).trim();
  return { duration: Number.parseFloat(out), bytes: statSync(filePath).size };
}

function isValidVideo(filePath: string, expectedSec: number, maxBytes = Number.POSITIVE_INFINITY): boolean {
  if (!existsSync(filePath)) return false;
  const { duration, bytes } = probeVideo(filePath);
  return bytes > 2_000_000 && bytes < maxBytes && Number.isFinite(duration) && Math.abs(duration - expectedSec) < 0.25;
}

function buildSocialAndQa(
  reel: DecemberReelSpec,
  masterMp4: string,
  socialMp4: string,
  dlMp4: string,
  qaPng: string,
): { duration: number; bytes: number } {
  execFileSync(
    FFMPEG,
    [
      "-y",
      "-i",
      masterMp4,
      "-map_metadata",
      "-1",
      "-c:v",
      "libx264",
      "-maxrate",
      "8500k",
      "-bufsize",
      "17000k",
      "-crf",
      "21",
      "-preset",
      "medium",
      "-pix_fmt",
      "yuv420p",
      "-c:a",
      "copy",
      "-movflags",
      "+faststart",
      socialMp4,
    ],
    { stdio: "ignore" },
  );

  copyFileSync(socialMp4, dlMp4);

  const [f1, f2, f3, f4] = reel.sceneFrames;
  const qFrames = [
    Math.min(90, Math.max(10, Math.floor(f1 / 2))),
    f1 + Math.min(120, Math.floor(f2 / 2)),
    f1 + f2 + Math.min(140, Math.floor(f3 / 2)),
    f1 + f2 + f3 + Math.min(150, Math.floor(f4 / 2)),
  ];
  const sel = qFrames.map((fr) => `eq(n,${fr})`).join("+");
  execFileSync(
    FFMPEG,
    ["-y", "-i", socialMp4, "-vf", `select='${sel}',scale=405:-1,tile=4x1`, "-frames:v", "1", "-update", "1", qaPng],
    { stdio: "ignore" },
  );

  const probed = probeVideo(socialMp4);
  if (probed.bytes >= MAX_SOCIAL_BYTES) {
    throw new Error(`${socialMp4} exceeded 50 MiB cap: ${probed.bytes} bytes`);
  }
  return probed;
}

function parseCli(): { force: boolean; only: Set<string> | null; concurrency: number } {
  const args = process.argv.slice(2);
  let force = false;
  let concurrency = 6;
  const onlyList: string[] = [];
  for (let i = 0; i < args.length; i += 1) {
    const arg = args[i];
    if (arg === "--force") {
      force = true;
    } else if (arg === "--concurrency" && args[i + 1]) {
      concurrency = Math.max(1, Number.parseInt(args[++i], 10) || 6);
    } else if (arg === "--only") {
      while (args[i + 1] && !args[i + 1].startsWith("--")) {
        onlyList.push(args[++i]);
      }
    }
  }
  return { force, only: onlyList.length > 0 ? new Set(onlyList) : null, concurrency };
}

async function main() {
  const { force, only, concurrency } = parseCli();
  for (const dir of [OUT_MASTER_DIR, OUT_SOCIAL_DIR, DOWNLOADS_DIR, QA_DIR]) {
    mkdirSync(dir, { recursive: true });
  }

  const allReels = JSON.parse(readFileSync(DATA_JSON, "utf8")) as DecemberReelSpec[];
  const queued = only ? allReels.filter((r) => only.has(r.compId) || only.has(r.id) || only.has(r.date)) : allReels;
  console.log(`Queued ${queued.length} reel(s) | single-bundle D3D11 ANGLE | concurrency=${concurrency}`);

  // Fast-path check before paying webpack bundle startup if everything queued is already valid
  const pending = force
    ? queued
    : queued.filter((reel) => {
        const prefix = `${reel.date}_${reel.id}`;
        const masterMp4 = path.join(OUT_MASTER_DIR, `${prefix}_${reel.compId}.mp4`);
        const socialMp4 = path.join(OUT_SOCIAL_DIR, `${prefix}_${reel.compId}_Social.mp4`);
        const dlMp4 = path.join(DOWNLOADS_DIR, `${prefix}_${reel.compId}_Social.mp4`);
        const qaPng = path.join(QA_DIR, `${prefix}_${reel.compId}_qa.png`);
        return !(
          isValidVideo(masterMp4, reel.durationSec) &&
          isValidVideo(socialMp4, reel.durationSec, MAX_SOCIAL_BYTES) &&
          existsSync(dlMp4) &&
          existsSync(qaPng)
        );
      });

  let serveUrl: string | null = null;
  let bundleDir: string | null = null;
  let browser: HeadlessBrowser | null = null;
  let renderedInCurrentBrowser = 0;

  if (pending.length > 0) {
    bundleDir = path.join(OUT_BASE, `.tmp-bundle-${Date.now()}`);
    console.log(`\n[1/2] Bundling project ONCE -> ${bundleDir} ...`);
    const t0 = Date.now();
    serveUrl = await bundleProject(bundleDir);
    console.log(`Bundle ready in ${((Date.now() - t0) / 1000).toFixed(1)}s.\n`);
  }

  const manifest: ManifestItem[] = [];
  const cpuHalf = Math.max(2, Math.floor(os.cpus().length / 3));

  try {
    for (const reel of queued) {
      const prefix = `${reel.date}_${reel.id}`;
      const masterMp4 = path.join(OUT_MASTER_DIR, `${prefix}_${reel.compId}.mp4`);
      const socialMp4 = path.join(OUT_SOCIAL_DIR, `${prefix}_${reel.compId}_Social.mp4`);
      const dlMp4 = path.join(DOWNLOADS_DIR, `${prefix}_${reel.compId}_Social.mp4`);
      const qaPng = path.join(QA_DIR, `${prefix}_${reel.compId}_qa.png`);

      if (
        !force &&
        isValidVideo(masterMp4, reel.durationSec) &&
        isValidVideo(socialMp4, reel.durationSec, MAX_SOCIAL_BYTES) &&
        existsSync(dlMp4) &&
        existsSync(qaPng)
      ) {
        const { duration, bytes } = probeVideo(socialMp4);
        console.log(`[SKIP] ${prefix} (${reel.compId}) verified (${duration.toFixed(2)}s, ${(bytes / 1048576).toFixed(2)} MiB)`);
        manifest.push({ compId: reel.compId, id: reel.id, date: reel.date, duration, socialBytes: bytes, master: masterMp4, social: socialMp4, qaPng });
        continue;
      }

      if (force || !isValidVideo(masterMp4, reel.durationSec)) {
        if (!serveUrl) throw new Error("Bundle URL missing");
        for (let attempt = 1; attempt <= 2; attempt += 1) {
          try {
            if (!browser || renderedInCurrentBrowser >= BROWSER_RECYCLE_INTERVAL) {
              if (browser) await browser.close({ silent: true }).catch(() => undefined);
              browser = await openBrowser("chrome", { chromiumOptions: { gl: "angle" } });
              renderedInCurrentBrowser = 0;
            }

            const tStart = Date.now();
            console.log(
              `\n=== [${reel.date}] Rendering ${reel.compId} (${reel.durationFrames}f @ 60 FPS${attempt > 1 ? ` | retry #${attempt}` : ""}) ===`,
            );
            const composition = await selectComposition({
              serveUrl,
              id: reel.compId,
              puppeteerInstance: browser,
              chromiumOptions: { gl: "angle" },
              inputProps: { spec: reel },
            });

            let lastPct = -1;
            await renderMedia({
              serveUrl,
              composition,
              inputProps: { spec: reel },
              outputLocation: masterMp4,
              codec: "h264",
              crf: 17,
              x264Preset: "fast",
              concurrency,
              offthreadVideoThreads: cpuHalf,
              offthreadVideoCacheSizeInBytes: 512 * 1024 * 1024,
              chromiumOptions: { gl: "angle" },
              puppeteerInstance: browser,
              muted: false,
              onProgress: ({ progress }) => {
                const pct = Math.floor(progress * 100);
                if (pct >= lastPct + 20 || pct === 100) {
                  lastPct = pct;
                  console.log(`   [${reel.id}] ${pct}% (${((Date.now() - tStart) / 1000).toFixed(0)}s)`);
                }
              },
            });
            renderedInCurrentBrowser += 1;
            break;
          } catch (err) {
            if (browser) await browser.close({ silent: true }).catch(() => undefined);
            browser = null;
            renderedInCurrentBrowser = 0;
            if (attempt === 2) throw err;
            console.warn(`   [RETRY ${reel.id}] Recycling Chrome after transient error:`, err);
          }
        }
      } else {
        console.log(`\n=== [${reel.date}] Re-mastering social + QA from valid master for ${reel.compId} ===`);
      }

      const { duration, bytes } = buildSocialAndQa(reel, masterMp4, socialMp4, dlMp4, qaPng);
      const mMiB = (statSync(masterMp4).size / 1048576).toFixed(2);
      const sMiB = (bytes / 1048576).toFixed(2);
      console.log(`   -> MASTER: ${mMiB} MiB | SOCIAL: ${sMiB} MiB (${duration.toFixed(2)}s) | QA: ${qaPng}`);
      manifest.push({ compId: reel.compId, id: reel.id, date: reel.date, duration, socialBytes: bytes, master: masterMp4, social: socialMp4, qaPng });
    }
  } finally {
    if (browser) await browser.close({ silent: true });
    if (bundleDir && existsSync(bundleDir)) {
      rmSync(bundleDir, { recursive: true, force: true });
    }
  }

  // Write full manifest across all reels present on disk if full run
  if (!only) {
    const manifestPath = path.join(OUT_BASE, "render_manifest.json");
    writeFileSync(manifestPath, JSON.stringify(manifest, null, 2), "utf8");
    console.log(`\nALL ${manifest.length} REELS COMPLETE -> ${manifestPath}`);
  }
}

void main().catch((err) => {
  console.error(err);
  process.exit(1);
});
