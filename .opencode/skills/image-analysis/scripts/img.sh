#!/bin/bash
# Image Analysis Skill - Wrapper Script
# Usage: ./img.sh <command> [args...]
# Commands: analyze, tile, compare, ocr, palette

set -e

SKILL_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
SCRIPTS_DIR="$SKILL_DIR/scripts"
PYTHON="${PYTHON:-python3}"

cmd="${1:-}"
shift || true

case "$cmd" in
  analyze|a)
    exec "$PYTHON" "$SCRIPTS_DIR/analyze.py" "$@"
    ;;
  tile|t)
    exec "$PYTHON" "$SCRIPTS_DIR/tile_inspect.py" "$@"
    ;;
  compare|c)
    exec "$PYTHON" "$SCRIPTS_DIR/compare.py" "$@"
    ;;
  ocr|text)
    exec "$PYTHON" "$SCRIPTS_DIR/extract_text.py" "$@"
    ;;
  palette|p)
    exec "$PYTHON" "$SCRIPTS_DIR/palette.py" "$@"
    ;;
  *)
    echo "Image Analysis Skill - Available commands:"
    echo "  analyze, a      - Full technical analysis (metadata, colors, quality)"
    echo "  tile, t         - Crop/upscale region for detail inspection"
    echo "  compare, c      - Visual diff between two images"
    echo "  ocr, text       - Extract text with layout (needs Tesseract)"
    echo "  palette, p      - Extract design-system color palette"
    echo ""
    echo "Examples:"
    echo "  ./img.sh analyze screenshot.png --tiles --ocr --json"
    echo "  ./img.sh tile screenshot.png --region 1,2 --grid 4x4 --scale 4"
    echo "  ./img.sh compare before.png after.png --output diff.png"
    echo "  ./img.sh ocr ui.png --lang eng+ara --json"
    echo "  ./img.sh palette photo.jpg --count 8 --format css"
    exit 1
    ;;
esac