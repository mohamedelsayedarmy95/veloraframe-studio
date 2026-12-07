# Image Analysis Skill

A comprehensive OpenCode skill for high-fidelity image inspection, analysis, and processing within the agent workflow.

## Capabilities

- **Image Metadata Extraction**: Dimensions, format, color space, EXIF data
- **Tile-Based Zooming & Inspection**: Crop and upscale regions for detail analysis
- **Color Analysis**: Histograms, dominant colors, palette extraction, contrast checking
- **OCR (Text Extraction)**: Via Tesseract when available, with layout preservation
- **UI Element Detection**: Find buttons, inputs, text regions, icons
- **Visual Diff/Comparison**: Pixel-level difference between images
- **Quality Assessment**: Blur detection, compression artifacts, resolution adequacy
- **Batch Processing**: Analyze multiple images with consistent reporting

## Installation

```bash
# Python dependencies (run once)
pip install pillow opencv-python pytesseract numpy

# Tesseract OCR engine (required for OCR)
# Windows: winget install UB-Mannheim.TesseractOCR
# macOS: brew install tesseract
# Linux: apt-get install tesseract-ocr
```

## Usage

### Quick Analysis (Model Vision)
```bash
# Attach image to conversation - model analyzes directly
# Best for: UI screenshots, charts, diagrams, photos
```

### Deep Technical Analysis (Python Tools)
```python
# Via skill scripts - run in terminal or agent execute
python .opencode/skills/image-analysis/scripts/analyze.py image.png --tiles --ocr --histogram
```

### Tile-Based Inspection
```python
# Extract and upscale specific regions
python .opencode/skills/image-analysis/scripts/tile_inspect.py image.png --grid 4x4 --region 2,1 --scale 4
```

## Scripts

| Script | Purpose |
|--------|---------|
| `analyze.py` | Full analysis report (metadata, colors, quality, OCR) |
| `tile_inspect.py` | Crop/upscale region with grid reference |
| `compare.py` | Visual diff between two images |
| `extract_text.py` | OCR with layout preservation |
| `palette.py` | Color palette extraction for design systems |

## Integration with OpenCode

- **Model Vision**: Attach images directly to chat - model sees full resolution
- **Browser Tool**: Open image in browser tab, use `snapshot`/`evaluate` for pixel analysis
- **Execute Tool**: Run Python scripts for programmatic analysis
- **Agent Subtasks**: Delegate batch analysis to `explore` or `general` agents

## Best Practices for High-Fidelity Analysis

1. **Send originals** - Avoid compressed previews; use `browser.tabs.open({ path })` for workspace images
2. **Tile for detail** - For small text/UI: use `tile_inspect.py` with 4x scale on target region
3. **OCR pipeline** - For text-heavy images: run `extract_text.py` first, feed text to model
4. **Color accuracy** - Use `palette.py` for design system extraction (outputs CSS/JSON)
5. **Diff verification** - Use `compare.py` for regression testing renders

## Configuration

Create `.opencode/image-analysis.json`:
```json
{
  "tesseract_path": "tesseract",
  "default_tile_scale": 4,
  "max_dimension": 4096,
  "ocr_languages": ["eng", "ara"],
  "quality_thresholds": {
    "blur": 100,
    "min_dimension": 100
  }
}
```