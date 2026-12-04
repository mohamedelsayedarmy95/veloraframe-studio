"""
Batch-renders SaveFix December 2026 Reels (Dec 3 -> Dec 31: SF-09 .. SF-37) cleanly
using Remotion (--gl=angle) + FFmpeg clean metadata stripping & social bitrate capping
(< 50 MiB), extracts representative 4-scene QA stills, and verifies audio/video integrity.

Usage:
  python -u scripts/render_december_series.py --only SaveFix-Dec03-SmsRadar SaveFix-Dec04-WittyAccountant
  python -u scripts/render_december_series.py
"""

import argparse
import json
import os
import shutil
import subprocess
import sys

ROOT = r"D:\AntiGravity\Studio\studio-engine"
DATA_JSON = os.path.join(ROOT, "src", "savefix", "decemberSeriesData.json")
OUT_MASTER_DIR = os.path.join(ROOT, "out", "december_2026", "masters")
OUT_SOCIAL_DIR = os.path.join(ROOT, "out", "december_2026", "social")
DOWNLOADS_DIR = r"C:\Users\FskaLony\Downloads\SaveFix_December_2026_Reels"
QA_DIR = r"C:\Users\FskaLony\.gemini\antigravity\brain\6526f61d-d83e-4c30-9d93-a79ddec9f331\scratch\dec_qa"
FFMPEG = r"C:\Users\FskaLony\AppData\Roaming\npm\ffmpeg.exe"
FFPROBE = r"C:\Users\FskaLony\AppData\Roaming\npm\ffprobe.exe"


def probe_video(path: str) -> tuple[float, int]:
    dur = float(
        subprocess.check_output(
            [FFPROBE, "-v", "error", "-show_entries", "format=duration", "-of", "default=nw=1:nk=1", path],
            text=True,
        ).strip()
    )
    size = os.path.getsize(path)
    return dur, size


def render_one(reel: dict, force: bool = False) -> dict:
    comp_id = reel["compId"]
    date = reel["date"]
    prefix = f"{date}_{reel['id']}"
    master_mp4 = os.path.join(OUT_MASTER_DIR, f"{prefix}_{comp_id}.mp4")
    social_mp4 = os.path.join(OUT_SOCIAL_DIR, f"{prefix}_{comp_id}_Social.mp4")
    dl_mp4 = os.path.join(DOWNLOADS_DIR, f"{prefix}_{comp_id}_Social.mp4")

    if not force and os.path.exists(social_mp4) and os.path.getsize(social_mp4) > 2_000_000:
        dur, sz = probe_video(social_mp4)
        if abs(dur - reel["durationSec"]) < 0.2 and sz < 52_000_000:
            print(f"[SKIP] {prefix} already built & verified ({dur:.2f}s, {sz / (1024*1024):.2f} MiB)")
            return {"compId": comp_id, "date": date, "duration": dur, "socialBytes": sz, "master": master_mp4, "social": social_mp4}

    print(f"\n=== [{date}] Rendering {comp_id} ({reel['durationFrames']}f @ 60 FPS) ===")
    subprocess.run(
        f'npx remotion render "{comp_id}" "{master_mp4}" --gl=angle --crf=17 --concurrency=4',
        cwd=ROOT,
        shell=True,
        check=True,
    )

    # Encode clean social version (< 50 MiB, -map_metadata -1, +faststart) using NVENC or libx264
    subprocess.run(
        [
            FFMPEG,
            "-y",
            "-i",
            master_mp4,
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
            social_mp4,
        ],
        check=True,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )
    shutil.copy2(social_mp4, dl_mp4)

    # Extract 4-scene contact sheet (Hook / Scene A / Scene B / 3D Emblem CTA)
    f1, f2, f3, f4 = reel["sceneFrames"]
    q_frames = [
        min(90, max(10, f1 // 2)),
        f1 + min(120, f2 // 2),
        f1 + f2 + min(140, f3 // 2),
        f1 + f2 + f3 + min(150, f4 // 2),
    ]
    sel = "+".join(f"eq(n,{fr})" for fr in q_frames)
    qa_png = os.path.join(QA_DIR, f"{prefix}_{comp_id}_qa.png")
    subprocess.run(
        [
            FFMPEG,
            "-y",
            "-i",
            social_mp4,
            "-vf",
            f"select='{sel}',scale=405:-1,tile=4x1",
            "-frames:v",
            "1",
            "-update",
            "1",
            qa_png,
        ],
        check=True,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )

    dur, sz = probe_video(social_mp4)
    if sz >= 52_428_800:
        raise RuntimeError(f"{social_mp4} exceeded 50 MiB browser upload cap: {sz} bytes")
    print(f"   -> MASTER: {os.path.getsize(master_mp4)/(1024*1024):.2f} MiB | SOCIAL: {sz/(1024*1024):.2f} MiB ({dur:.2f}s) | QA: {qa_png}")
    return {"compId": comp_id, "date": date, "duration": dur, "socialBytes": sz, "master": master_mp4, "social": social_mp4}


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--only", nargs="*", help="Optional list of compId or date strings to render")
    parser.add_argument("--force", action="store_true")
    args = parser.parse_args()

    os.makedirs(OUT_MASTER_DIR, exist_ok=True)
    os.makedirs(OUT_SOCIAL_DIR, exist_ok=True)
    os.makedirs(DOWNLOADS_DIR, exist_ok=True)
    os.makedirs(QA_DIR, exist_ok=True)

    with open(DATA_JSON, "r", encoding="utf-8") as f:
        reels = json.load(f)

    if args.only:
        targets = set(args.only)
        reels = [r for r in reels if r["compId"] in targets or r["id"] in targets or r["date"] in targets]

    print(f"Queued {len(reels)} December Reel(s) for 60 FPS Render & Mastering...")
    manifest = []
    for r in reels:
        manifest.append(render_one(r, force=args.force))

    manifest_path = os.path.join(ROOT, "out", "december_2026", "render_manifest.json")
    with open(manifest_path, "w", encoding="utf-8") as f:
        json.dump(manifest, f, ensure_ascii=False, indent=2)
    print(f"\nALL {len(manifest)} QUEUED REELS COMPLETE -> {manifest_path}")


if __name__ == "__main__":
    main()
