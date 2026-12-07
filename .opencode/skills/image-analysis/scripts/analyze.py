#!/usr/bin/env python3
"""
Image Analysis Script - Comprehensive technical analysis of images.
Run: python analyze.py <image_path> [--tiles] [--ocr] [--histogram] [--json]
"""
import sys
import json
import argparse
from pathlib import Path
from PIL import Image, ImageStat, ImageFilter
import numpy as np

try:
    import cv2
    CV2_AVAILABLE = True
except ImportError:
    CV2_AVAILABLE = False

try:
    import pytesseract
    TESSERACT_AVAILABLE = True
except ImportError:
    TESSERACT_AVAILABLE = False


def analyze_image(image_path, args):
    """Perform comprehensive image analysis."""
    img = Image.open(image_path)
    img_rgb = img.convert('RGB')
    arr = np.array(img_rgb)
    h, w, c = arr.shape

    result = {
        "file": str(image_path),
        "metadata": {
            "format": img.format,
            "mode": img.mode,
            "width": w,
            "height": h,
            "channels": c,
            "aspect_ratio": round(w / h, 3),
            "megapixels": round(w * h / 1_000_000, 2),
            "file_size_bytes": Path(image_path).stat().st_size,
        },
        "color_analysis": analyze_colors(arr),
        "quality": assess_quality(arr, img),
    }

    if args.histogram:
        result["histogram"] = compute_histogram(arr)

    if args.tiles:
        result["tiles"] = generate_tile_grid(arr, args.tile_grid)

    if args.ocr:
        result["ocr"] = extract_text(img) if TESSERACT_AVAILABLE else {"error": "Tesseract not available"}

    if args.ui_detect and CV2_AVAILABLE:
        result["ui_elements"] = detect_ui_elements(arr)

    return result


def analyze_colors(arr):
    """Analyze color distribution and dominant colors."""
    h, w, _ = arr.shape
    pixels = arr.reshape(-1, 3)

    # Mean/std per channel
    mean_rgb = pixels.mean(axis=0).astype(int).tolist()
    std_rgb = pixels.std(axis=0).astype(int).tolist()

    # Dominant colors via k-means (simplified: histogram peaks)
    hist_r, _ = np.histogram(pixels[:, 0], bins=16, range=(0, 256))
    hist_g, _ = np.histogram(pixels[:, 1], bins=16, range=(0, 256))
    hist_b, _ = np.histogram(pixels[:, 2], bins=16, range=(0, 256))

    # Brightness distribution
    gray = pixels.mean(axis=1)
    brightness_mean = float(gray.mean())
    brightness_std = float(gray.std())

    # Contrast (RMS contrast)
    contrast = float(gray.std() / 127.5)

    return {
        "mean_rgb": mean_rgb,
        "std_rgb": std_rgb,
        "brightness": {"mean": round(brightness_mean, 1), "std": round(brightness_std, 1)},
        "contrast_rms": round(contrast, 3),
        "histogram_peaks": {
            "r": int(np.argmax(hist_r) * 16),
            "g": int(np.argmax(hist_g) * 16),
            "b": int(np.argmax(hist_b) * 16),
        }
    }


def compute_histogram(arr):
    """Compute full 256-bin histograms per channel."""
    h, w, _ = arr.shape
    pixels = arr.reshape(-1, 3)
    hist_r, _ = np.histogram(pixels[:, 0], bins=256, range=(0, 256))
    hist_g, _ = np.histogram(pixels[:, 1], bins=256, range=(0, 256))
    hist_b, _ = np.histogram(pixels[:, 2], bins=256, range=(0, 256))
    return {"r": hist_r.tolist(), "g": hist_g.tolist(), "b": hist_b.tolist()}


def assess_quality(arr, img):
    """Assess image quality metrics."""
    gray = cv2.cvtColor(arr, cv2.COLOR_RGB2GRAY) if CV2_AVAILABLE else np.mean(arr, axis=2).astype(np.uint8)

    # Blur detection (Laplacian variance)
    if CV2_AVAILABLE:
        laplacian_var = cv2.Laplacian(gray, cv2.CV_64F).var()
        blur_score = float(laplacian_var)
    else:
        # Fallback: PIL-based blur estimate
        pil_gray = img.convert('L')
        laplacian = pil_gray.filter(ImageFilter.Kernel((3, 3), [0, -1, 0, -1, 4, -1, 0, -1, 0], scale=1))
        stat = ImageStat.Stat(laplacian)
        blur_score = stat.var[0]

    # Dynamic range
    dr = int(gray.max() - gray.min())

    return {
        "blur_score": round(blur_score, 1),
        "blur_assessment": "sharp" if blur_score > 100 else ("moderate" if blur_score > 50 else "blurry"),
        "dynamic_range": dr,
        "has_full_range": dr > 240,
    }


def generate_tile_grid(arr, grid_spec):
    """Generate tile grid reference for inspection."""
    h, w, _ = arr.shape
    if 'x' in grid_spec:
        cols, rows = map(int, grid_spec.split('x'))
    else:
        cols = rows = int(grid_spec)

    tile_h, tile_w = h // rows, w // cols
    tiles = []
    for r in range(rows):
        for c in range(cols):
            y1, y2 = r * tile_h, min((r + 1) * tile_h, h)
            x1, x2 = c * tile_w, min((c + 1) * tile_w, w)
            tile = arr[y1:y2, x1:x2]
            mean_color = tile.mean(axis=(0, 1)).astype(int).tolist()
            tiles.append({
                "grid": f"{r},{c}",
                "region": {"x": x1, "y": y1, "w": x2 - x1, "h": y2 - y1},
                "mean_rgb": mean_color,
            })
    return {"grid": f"{rows}x{cols}", "tile_size": f"{tile_w}x{tile_h}", "tiles": tiles}


def extract_text(img):
    """Extract text via OCR with layout info."""
    try:
        # Get detailed OCR data
        data = pytesseract.image_to_data(img, output_type=pytesseract.Output.DICT)
        text_blocks = []
        for i in range(len(data['text'])):
            if data['text'][i].strip():
                text_blocks.append({
                    "text": data['text'][i],
                    "conf": data['conf'][i],
                    "bbox": {
                        "x": data['left'][i],
                        "y": data['top'][i],
                        "w": data['width'][i],
                        "h": data['height'][i],
                    }
                })
        full_text = pytesseract.image_to_string(img)
        return {"full_text": full_text.strip(), "blocks": text_blocks, "block_count": len(text_blocks)}
    except Exception as e:
        return {"error": str(e)}


def detect_ui_elements(arr):
    """Detect UI-like elements (buttons, inputs, text regions)."""
    gray = cv2.cvtColor(arr, cv2.COLOR_RGB2GRAY)
    edges = cv2.Canny(gray, 50, 150)
    contours, _ = cv2.findContours(edges, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)

    elements = []
    for cnt in contours:
        x, y, w, h = cv2.boundingRect(cnt)
        area = w * h
        if 200 < area < 50000:  # Filter noise and full-image
            aspect = w / h
            rect = cv2.minAreaRect(cnt)
            elements.append({
                "bbox": {"x": int(x), "y": int(y), "w": int(w), "h": int(h)},
                "area": int(area),
                "aspect_ratio": round(aspect, 2),
                "type_guess": guess_element_type(w, h, aspect, gray[y:y+h, x:x+w]),
            })
    return {"count": len(elements), "elements": elements[:50]}  # Limit output


def guess_element_type(w, h, aspect, roi):
    """Heuristic UI element classification."""
    if aspect > 5 and h < 40:
        return "input_field"
    elif 0.8 < aspect < 1.2 and 30 < w < 100:
        return "button/icon"
    elif aspect > 3 and h > 20:
        return "text_line"
    elif w > 200 and h > 100:
        return "panel/card"
    return "unknown"


def main():
    parser = argparse.ArgumentParser(description="Comprehensive image analysis")
    parser.add_argument("image", help="Path to image file")
    parser.add_argument("--tiles", action="store_true", help="Generate tile grid")
    parser.add_argument("--tile-grid", default="4x4", help="Grid spec (e.g., 4x4 or 3)")
    parser.add_argument("--ocr", action="store_true", help="Extract text via OCR")
    parser.add_argument("--histogram", action="store_true", help="Full 256-bin histograms")
    parser.add_argument("--ui-detect", action="store_true", help="Detect UI elements (needs OpenCV)")
    parser.add_argument("--json", action="store_true", help="Output JSON")
    parser.add_argument("--output", "-o", help="Output file path")
    args = parser.parse_args()

    result = analyze_image(args.image, args)

    output = json.dumps(result, indent=2, ensure_ascii=False) if args.json else str(result)
    if args.output:
        Path(args.output).write_text(output, encoding='utf-8')
    else:
        print(output)


if __name__ == "__main__":
    main()