#!/usr/bin/env python3
"""
OCR Text Extraction Script - Extract text with layout preservation.
Run: python extract_text.py <image_path> [--lang eng+ara] [--json] [--output text.json]
"""
import sys
import argparse
import json
from pathlib import Path
from PIL import Image

try:
    import pytesseract
    TESSERACT_AVAILABLE = True
except ImportError:
    TESSERACT_AVAILABLE = False


def extract_text(image_path, args):
    """Extract text with layout information."""
    if not TESSERACT_AVAILABLE:
        return {"error": "pytesseract not installed. Run: pip install pytesseract"}

    img = Image.open(image_path).convert('RGB')

    try:
        # Detailed data with bounding boxes
        data = pytesseract.image_to_data(
            img,
            lang=args.lang,
            output_type=pytesseract.Output.DICT
        )

        # Group by block/paragraph/line
        blocks = []
        current_block = None
        for i in range(len(data['text'])):
            text = data['text'][i].strip()
            if not text:
                continue

            conf = data['conf'][i]
            if conf < args.min_conf:
                continue

            block_num = data['block_num'][i]
            par_num = data['par_num'][i]
            line_num = data['line_num'][i]

            item = {
                "text": text,
                "confidence": conf,
                "bbox": {
                    "x": data['left'][i],
                    "y": data['top'][i],
                    "w": data['width'][i],
                    "h": data['height'][i],
                },
                "block": block_num,
                "paragraph": par_num,
                "line": line_num,
            }

            # Group by block
            if current_block is None or current_block["block"] != block_num:
                if current_block:
                    blocks.append(current_block)
                current_block = {
                    "block": block_num,
                    "paragraphs": [],
                    "bbox": item["bbox"].copy(),
                }

            # Group by paragraph
            para = None
            for p in current_block["paragraphs"]:
                if p["paragraph"] == par_num:
                    para = p
                    break
            if para is None:
                para = {"paragraph": par_num, "lines": [], "bbox": item["bbox"].copy()}
                current_block["paragraphs"].append(para)

            # Group by line
            line = None
            for l in para["lines"]:
                if l["line"] == line_num:
                    line = l
                    break
            if line is None:
                line = {"line": line_num, "words": [], "bbox": item["bbox"].copy(), "text": ""}
                para["lines"].append(line)

            line["words"].append(item)
            line["text"] += (" " if line["text"] else "") + text

            # Expand block/paragraph bbox
            for bbox_key in ['x', 'y', 'w', 'h']:
                if bbox_key in ['x', 'y']:
                    current_block["bbox"][bbox_key] = min(current_block["bbox"][bbox_key], item["bbox"][bbox_key])
                    para["bbox"][bbox_key] = min(para["bbox"][bbox_key], item["bbox"][bbox_key])
                else:
                    x2 = item["bbox"]["x"] + item["bbox"]["w"]
                    y2 = item["bbox"]["y"] + item["bbox"]["h"]
                    cx2 = current_block["bbox"]["x"] + current_block["bbox"]["w"]
                    cy2 = current_block["bbox"]["y"] + current_block["bbox"]["h"]
                    current_block["bbox"]["w"] = max(cx2, x2) - current_block["bbox"]["x"]
                    current_block["bbox"]["h"] = max(cy2, y2) - current_block["bbox"]["y"]

        if current_block:
            blocks.append(current_block)

        # Full text
        full_text = pytesseract.image_to_string(img, lang=args.lang)

        return {
            "source": str(image_path),
            "languages": args.lang,
            "full_text": full_text.strip(),
            "word_count": len(full_text.split()),
            "blocks": blocks,
            "block_count": len(blocks),
        }

    except Exception as e:
        return {"error": str(e)}


def main():
    parser = argparse.ArgumentParser(description="OCR text extraction with layout")
    parser.add_argument("image", help="Path to image file")
    parser.add_argument("--lang", default="eng", help="Tesseract language(s), e.g., eng+ara")
    parser.add_argument("--min-conf", type=int, default=30, help="Minimum confidence threshold")
    parser.add_argument("--json", action="store_true", help="Output JSON")
    parser.add_argument("--output", "-o", help="Output file path")
    args = parser.parse_args()

    result = extract_text(args.image, args)

    output = json.dumps(result, indent=2, ensure_ascii=False)
    if args.output:
        Path(args.output).write_text(output, encoding='utf-8')
    else:
        print(output)


if __name__ == "__main__":
    main()