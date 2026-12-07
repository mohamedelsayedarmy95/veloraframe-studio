#!/usr/bin/env python3
"""
Visual Diff Script - Compare two images pixel-by-pixel.
Run: python compare.py <image1> <image2> [--threshold 10] [--output diff.png] [--json]
"""
import sys
import argparse
import json
from pathlib import Path
from PIL import Image, ImageChops, ImageEnhance
import numpy as np


def compare_images(img1_path, img2_path, args):
    """Compare two images and generate diff."""
    img1 = Image.open(img1_path).convert('RGB')
    img2 = Image.open(img2_path).convert('RGB')

    # Resize to match if needed
    if img1.size != img2.size:
        img2 = img2.resize(img1.size, Image.LANCZOS)

    arr1 = np.array(img1, dtype=np.float32)
    arr2 = np.array(img2, dtype=np.float32)

    # Absolute difference
    diff_arr = np.abs(arr1 - arr2)
    max_diff = diff_arr.max()
    mean_diff = diff_arr.mean()
    rmse = np.sqrt(np.mean(diff_arr ** 2))

    # Per-channel stats
    channel_stats = {}
    for i, ch in enumerate(['r', 'g', 'b']):
        ch_diff = diff_arr[:, :, i]
        channel_stats[ch] = {
            "max": float(ch_diff.max()),
            "mean": float(ch_diff.mean()),
            "std": float(ch_diff.std()),
        }

    # Create visual diff image
    diff_img = Image.fromarray(diff_arr.astype(np.uint8))

    # Threshold for visibility
    if args.threshold > 0:
        diff_arr_thresh = np.where(diff_arr > args.threshold, diff_arr, 0)
        diff_img = Image.fromarray(diff_arr_thresh.astype(np.uint8))

    # Enhance diff for visibility
    if args.enhance:
        enhancer = ImageEnhance.Brightness(diff_img)
        diff_img = enhancer.enhance(args.enhance)

    # Overlay diff on original (red channel)
    if args.overlay:
        overlay = Image.new('RGB', img1.size, (0, 0, 0))
        overlay_arr = np.array(overlay)
        overlay_arr[:, :, 0] = diff_arr[:, :, 0]  # Red channel
        overlay_img = Image.fromarray(overlay_arr.astype(np.uint8))
        blended = Image.blend(img1, overlay_img, alpha=0.5)
        if args.output:
            base = Path(args.output).stem
            blended.save(f"{base}_overlay.png")

    if args.output:
        diff_img.save(args.output)

    # SSIM-like similarity (simplified)
    similarity = float(1.0 - (rmse / 255.0))

    def to_serializable(obj):
        if isinstance(obj, (np.floating, np.integer)):
            return float(obj)
        if isinstance(obj, dict):
            return {k: to_serializable(v) for k, v in obj.items()}
        if isinstance(obj, list):
            return [to_serializable(v) for v in obj]
        return obj

    result = {
        "image1": str(img1_path),
        "image2": str(img2_path),
        "dimensions": img1.size,
        "metrics": to_serializable({
            "max_pixel_diff": float(max_diff),
            "mean_pixel_diff": round(float(mean_diff), 3),
            "rmse": round(float(rmse), 3),
            "similarity_score": round(similarity, 4),
            "channel_stats": channel_stats,
        }),
        "assessment": "identical" if max_diff == 0 else (
            "near_identical" if similarity > 0.99 else
            "similar" if similarity > 0.95 else
            "different" if similarity > 0.8 else
            "very_different"
        ),
    }

    if args.output:
        result["diff_output"] = args.output

    return result


def main():
    parser = argparse.ArgumentParser(description="Visual image comparison")
    parser.add_argument("image1", help="First image path")
    parser.add_argument("image2", help="Second image path")
    parser.add_argument("--threshold", type=int, default=0, help="Diff threshold (0-255)")
    parser.add_argument("--enhance", type=float, default=1.0, help="Brightness enhancement for diff")
    parser.add_argument("--overlay", action="store_true", help="Create overlay on first image")
    parser.add_argument("--output", "-o", help="Diff output path")
    parser.add_argument("--json", action="store_true", help="Output JSON")
    args = parser.parse_args()

    result = compare_images(args.image1, args.image2, args)

    if args.json:
        print(json.dumps(result, indent=2))
    else:
        print(f"Comparison: {result['assessment']} (similarity: {result['metrics']['similarity_score']:.1%})")
        print(f"  Max diff: {result['metrics']['max_pixel_diff']:.0f}, RMSE: {result['metrics']['rmse']:.2f}")
        if args.output:
            print(f"  Diff saved: {args.output}")


if __name__ == "__main__":
    main()