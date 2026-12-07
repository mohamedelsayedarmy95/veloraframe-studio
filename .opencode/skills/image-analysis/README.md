# Image Analysis Skill

Professional-grade image inspection and analysis tools for OpenCode.

## Quick Start

```bash
# From project root
cd .opencode/skills/image-analysis

# Full analysis
python scripts/analyze.py path/to/image.png --tiles --ocr --histogram --json

# Tile inspection (zoom into region)
python scripts/tile_inspect.py path/to/image.png --region 1,2 --grid 4x4 --scale 4 --output zoom.png

# Visual diff
python scripts/compare.py before.png after.png --output diff.png

# OCR (requires Tesseract)
python scripts/extract_text.py ui.png --lang eng+ara --json

# Color palette for design systems
python scripts/palette.py photo.jpg --count 8 --format css
```

## PowerShell Wrapper

```powershell
# From .opencode/skills/image-analysis/scripts
.\img.ps1 analyze screenshot.png --tiles --json
.\img.ps1 tile screenshot.png --region 1,2 --grid 4x4 --scale 4
.\img.ps1 compare before.png after.png --output diff.png
```

## Dependencies

| Package | Purpose | Install |
|---------|---------|---------|
| `pillow` | Core image processing | `pip install pillow` |
| `opencv-python` | Advanced CV (blur, edges, contours) | `pip install opencv-python` |
| `numpy` | Numerical arrays | `pip install numpy` |
| `pytesseract` | OCR wrapper | `pip install pytesseract` |
| `scikit-learn` | K-means color clustering | `pip install scikit-learn` |
| `tesseract-ocr` | OCR engine (system) | `winget install UB-Mannheim.TesseractOCR` |

## Integration with OpenCode Workflows

### 1. Model Vision (Native)
- Attach images directly to chat
- Model analyzes at full resolution
- Best for: UI screenshots, charts, diagrams, photos

### 2. Browser Tool (Pixel Access)
```python
tab = await tools.browser.tabs.open({ path: "out/image.png" })
await tools.browser.wait({ tabID: tab.id })
result = await tools.browser.evaluate({ tabID: tab.id, script: "..." })
```

### 3. Execute Tool (Programmatic)
```python
# Run analysis scripts
result = await tools.execute({ code: "..." })
```

### 4. Agent Delegation (Batch)
```python
# Delegate to explore agent for batch analysis
await tools.subagent({ agent: "explore", prompt: "Analyze all images in out/..." })
```

## Best Practices for High-Fidelity Analysis

### For Small Text / UI Details
```bash
# 1. Tile the region of interest
python scripts/tile_inspect.py screenshot.png --region 2,1 --grid 4x4 --scale 4 --output detail.png

# 2. Run OCR on the upscaled tile
python scripts/extract_text.py detail.png --lang eng+ara --json

# 3. Feed extracted text to model for interpretation
```

### For Design System Extraction
```bash
# Extract palette as CSS custom properties
python scripts/palette.py design-ref.jpg --count 10 --format css > palette.css

# Or Tailwind config
python scripts/palette.py design-ref.jpg --count 8 --format tailwind
```

### For Render Regression Testing
```bash
# Compare renders
python scripts/compare.py expected.png actual.png --output diff.png --json

# CI integration: fail if similarity < 0.99
```

### For Video Frame Analysis
```bash
# Extract frames with ffmpeg
ffmpeg -i video.mp4 -vf "fps=1" frame_%04d.png

# Batch analyze
for f in frame_*.png; do
  python scripts/analyze.py "$f" --json > "analysis_${f%.png}.json"
done
```

## Configuration

Create `.opencode/image-analysis.json` in project root:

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

## Script Reference

### `analyze.py` - Comprehensive Analysis
```bash
python analyze.py image.png [--tiles] [--tile-grid 4x4] [--ocr] [--histogram] [--ui-detect] [--json] [--output report.json]
```
Outputs: metadata, color stats, quality metrics, tile grid, histogram, OCR text, UI elements

### `tile_inspect.py` - Region Zoom
```bash
python tile_inspect.py image.png --region 1,2 --grid 4x4 --scale 4 [--enhance] [--output zoom.png] [--json]
```
Crops grid region, upscales with LANCZOS, optional sharpen/contrast boost

### `compare.py` - Visual Diff
```bash
python compare.py img1.png img2.png [--threshold 10] [--enhance 5] [--overlay] [--output diff.png] [--json]
```
Pixel-wise diff with RMSE, similarity score, per-channel stats, visual diff output

### `extract_text.py` - OCR with Layout
```bash
python extract_text.py image.png [--lang eng+ara] [--min-conf 30] [--json] [--output text.json]
```
Returns full text + hierarchical blocks (block/paragraph/line/word) with bboxes and confidence

### `palette.py` - Design System Palette
```bash
python palette.py image.jpg [--count 8] [--method kmeans|histogram] [--format css|scss|tailwind|json] [--output palette.json]
```
K-means clustering for dominant colors, outputs CSS variables, SCSS, Tailwind config, or JSON

## Troubleshooting

| Issue | Solution |
|-------|----------|
| `TesseractNotFoundError` | Install Tesseract: `winget install UB-Mannheim.TesseractOCR` |
| `ModuleNotFoundError: cv2` | `pip install opencv-python` |
| `ModuleNotFoundError: sklearn` | `pip install scikit-learn` |
| JSON serialization error | Fixed in v1.1 - uses `to_serializable()` helper |
| Large images slow | Scripts auto-downsample to 50k pixels for k-means |

## License

Part of VeloraFrame Studio - Internal tooling skill.