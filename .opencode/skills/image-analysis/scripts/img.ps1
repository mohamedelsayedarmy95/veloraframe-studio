# Image Analysis Skill - PowerShell Wrapper
# Usage: .\img.ps1 <command> [args...]
# Commands: analyze, tile, compare, ocr, palette

param(
    [Parameter(Mandatory=$true, Position=0)]
    [string]$Command,
    [Parameter(ValueFromRemainingArguments=$true)]
    [string[]]$Args
)

$SkillDir = Split-Path -Parent $PSScriptRoot
$ScriptsDir = Join-Path $SkillDir 'scripts'
$Python = 'python'

switch ($Command) {
    'analyze' { &$Python "$ScriptsDir\analyze.py" @Args }
    'tile' { &$Python "$ScriptsDir\tile_inspect.py" @Args }
    'compare' { &$Python "$ScriptsDir\compare.py" @Args }
    'ocr' { &$Python "$ScriptsDir\extract_text.py" @Args }
    'palette' { &$Python "$ScriptsDir\palette.py" @Args }
    default {
        Write-Host 'Image Analysis Skill - Available commands:'
        Write-Host '  analyze, a      - Full technical analysis (metadata, colors, quality)'
        Write-Host '  tile, t         - Crop/upscale region for detail inspection'
        Write-Host '  compare, c      - Visual diff between two images'
        Write-Host '  ocr, text       - Extract text with layout (needs Tesseract)'
        Write-Host '  palette, p      - Extract design-system color palette'
        Write-Host ''
        Write-Host 'Examples:'
        Write-Host '  .\img.ps1 analyze screenshot.png --tiles --ocr --json'
        Write-Host '  .\img.ps1 tile screenshot.png --region 1,2 --grid 4x4 --scale 4'
        Write-Host '  .\img.ps1 compare before.png after.png --output diff.png'
        Write-Host '  .\img.ps1 ocr ui.png --lang eng+ara --json'
        Write-Host '  .\img.ps1 palette photo.jpg --count 8 --format css'
        exit 1
    }
}