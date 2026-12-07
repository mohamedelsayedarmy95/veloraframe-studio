#!/usr/bin/env python3
"""
Tile Inspection Script - Crop, upscale, and inspect specific regions of an image.
Run: python tile_inspect.py <image_path> --region R,C --grid 4x4 --scale 4 --output out.png
"""
import sys
import argparse
from pathlib import Path
from PIL import Image
import numpy as np


def inspect_tile(image_path, args):
    """Extract and upscale a tile region."""
    img = Image.open(image_path).convert('RGB')
    w, h = img.size

    # Parse grid
    if 'x' in args.grid:
        cols, rows = map(int, args.grid.split('x'))
    else:
        cols = rows = int(args.grid)

    tile_w, tile_h = w // cols, h // rows

    # Parse region
    r, c = map(int, args.region.split(','))
    if r >= rows or c >= cols:
        raise ValueError(f"Region {r},{c} out of bounds for {rows}x{cols} grid")

    x1, y1 = c * tile_w, r * tile_h
    x2, y2 = min(x1 + tile_w, w), min(y1 + tile_h, h)

    # Crop tile
    tile = img.crop((x1, y1, x2, y2))

    # Upscale
    if args.scale > 1:
        new_size = (tile.width * args.scale, tile.height * args.scale)
        tile = tile.resize(new_size, Image.LANCZOS)

    # Optional: enhance for inspection
    if args.enhance:
        from PIL import ImageEnhance, ImageFilter
        tile = tile.filter(ImageFilter.SHARPEN)
        enhancer = ImageEnhance.Contrast(tile)
        tile = enhancer.enhance(1.2)

    # Save
    output_path = args.output or f"tile_{r}_{c}_scale{args.scale}.png"
    tile.save(output_path)

    return {
        "source": str(image_path),
        "grid": f"{rows}x{cols}",
        "tile_index": f"{r},{c}",
        "tile_region": {"x": x1, "y": y1, "w": x2 - x1, "h": y2 - y1},
        "tile_size_original": f"{tile_w}x{tile_h}",
        "tile_size_output": f"{tile.width}x{tile.height}",
        "scale": args.scale,
        "output": output_path,
    }


def main():
    parser = argparse.ArgumentParser(description="Tile-based image inspection")
    parser.add_argument("image", help="Path to image file")
    parser.add_argument("--region", required=True, help="Tile region as row,col (0-indexed)")
    parser.add_argument("--grid", default="4x4", help="Grid spec (e.g., 4x4 or 3)")
    parser.add_argument("--scale", type=int, default=4, help="Upscale factor")
    parser.add_argument("--enhance", action="store_true", help="Sharpen and boost contrast")
    parser.add_argument("--output", "-o", help="Output file path")
    parser.add_argument("--json", action="store_true", help="Output JSON metadata")
    args = parser.parse_args()

    result = inspect_tile(args.image, args)

    if args.json:
        import json
        print(json.dumps(result, indent=2))
    else:
        print(f"Extracted tile {args.region} from {args.grid} grid")
        print(f"  Source region: {result['tile_region']}")
        print(f"  Output: {result['output']} ({result['tile_size_output']})")


if __name__ == "__main__":
    main()