#!/usr/bin/env python3
"""
Color Palette Extraction - Extract design-system ready color palettes from images.
Run: python palette.py <image_path> [--count 8] [--format css|json|scss|tailwind] [--output palette.json]
"""
import sys
import argparse
import json
from pathlib import Path
from PIL import Image
import numpy as np

try:
    from sklearn.cluster import KMeans
    SKLEARN_AVAILABLE = True
except ImportError:
    SKLEARN_AVAILABLE = False


def extract_palette(image_path, args):
    """Extract dominant colors using k-means clustering."""
    img = Image.open(image_path).convert('RGB')
    arr = np.array(img).reshape(-1, 3)

    # Downsample for speed
    if len(arr) > 50000:
        idx = np.random.choice(len(arr), 50000, replace=False)
        arr = arr[idx]

    if SKLEARN_AVAILABLE and args.method == "kmeans":
        kmeans = KMeans(n_clusters=args.count, random_state=42, n_init=10)
        kmeans.fit(arr)
        colors = kmeans.cluster_centers_.astype(int)
        # Sort by frequency
        labels = kmeans.labels_
        counts = np.bincount(labels)
        order = np.argsort(-counts)
        colors = colors[order]
        frequencies = counts[order] / len(labels)
    else:
        # Fallback: histogram-based quantization
        colors, frequencies = histogram_palette(arr, args.count)

    # Convert to hex
    palette = []
    for i, (color, freq) in enumerate(zip(colors, frequencies)):
        r, g, b = color
        hex_color = f"#{r:02x}{g:02x}{b:02x}"
        palette.append({
            "index": i,
            "rgb": [int(r), int(g), int(b)],
            "hex": hex_color,
            "hsl": rgb_to_hsl(r, g, b),
            "frequency": round(float(freq), 4),
            "percentage": round(float(freq) * 100, 1),
        })

    return {
        "source": str(image_path),
        "method": args.method,
        "color_count": args.count,
        "palette": palette,
    }


def histogram_palette(arr, count):
    """Fallback palette extraction using color histogram quantization."""
    # Quantize to 32 levels per channel
    quantized = (arr // 8) * 8
    unique, counts = np.unique(quantized, axis=0, return_counts=True)
    order = np.argsort(-counts)[:count]
    colors = unique[order]
    frequencies = counts[order] / len(arr)
    return colors, frequencies


def rgb_to_hsl(r, g, b):
    """Convert RGB to HSL."""
    r, g, b = r / 255.0, g / 255.0, b / 255.0
    mx, mn = max(r, g, b), min(r, g, b)
    df = mx - mn
    l = (mx + mn) / 2
    if df == 0:
        h = s = 0
    else:
        s = df / (1 - abs(2 * l - 1))
        if mx == r:
            h = (60 * ((g - b) / df) + 360) % 360
        elif mx == g:
            h = (60 * ((b - r) / df) + 120) % 360
        else:
            h = (60 * ((r - g) / df) + 240) % 360
    return {"h": round(h), "s": round(s * 100), "l": round(l * 100)}


def format_output(palette_data, fmt):
    """Format palette for different output formats."""
    colors = palette_data["palette"]

    if fmt == "css":
        lines = [":root {"]
        for c in colors:
            name = f"--color-{c['index']}"
            lines.append(f"  {name}: {c['hex']};  /* {c['percentage']}% */")
        lines.append("}")
        return "\n".join(lines)

    elif fmt == "scss":
        lines = []
        for c in colors:
            name = f"$color-{c['index']}"
            lines.append(f"{name}: {c['hex']};  // {c['percentage']}%")
        return "\n".join(lines)

    elif fmt == "tailwind":
        lines = ["// tailwind.config.js additions", "module.exports = {"]
        lines.append("  theme: {")
        lines.append("    extend: {")
        lines.append("      colors: {")
        for c in colors:
            name = f"brand-{c['index']}"
            lines.append(f"        '{name}': '{c['hex']}',  // {c['percentage']}%")
        lines.append("      },")
        lines.append("    },")
        lines.append("  },")
        lines.append("};")
        return "\n".join(lines)

    elif fmt == "json":
        return json.dumps(palette_data, indent=2)

    else:
        return str(palette_data)


def main():
    parser = argparse.ArgumentParser(description="Extract design-system color palette")
    parser.add_argument("image", help="Path to image file")
    parser.add_argument("--count", "-n", type=int, default=8, help="Number of colors")
    parser.add_argument("--method", choices=["kmeans", "histogram"], default="kmeans", help="Extraction method")
    parser.add_argument("--format", "-f", choices=["css", "scss", "tailwind", "json"], default="json", help="Output format")
    parser.add_argument("--output", "-o", help="Output file path")
    args = parser.parse_args()

    result = extract_palette(args.image, args)
    output = format_output(result, args.format)

    if args.output:
        Path(args.output).write_text(output, encoding='utf-8')
    else:
        print(output)


if __name__ == "__main__":
    main()