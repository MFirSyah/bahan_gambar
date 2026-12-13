<#
.SYNOPSIS
  Creates an isolated Python virtual environment (.venv-rea) for the `rea-video` CLI
  used during PHASE 2 (Style Research), without modifying global Python packages
  (prevents overwriting global opencv-python 5.x with opencv-python-headless <5).

.NOTES
  DO NOT run automatically during PHASE 1. Run manually only when preparing for PHASE 2.
#>
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$venvDir = Join-Path $root '.venv-rea'
$repoDir = Join-Path $root 'skills-sources\rea-video'

if (-not (Test-Path $repoDir)) {
  throw "Upstream rea-video repo not found at $repoDir"
}

Write-Host "Creating isolated venv at $venvDir ..."
uv venv $venvDir --python 3.12
$py = Join-Path $venvDir 'Scripts\python.exe'
Write-Host "Installing rea-video[ocr] inside $venvDir ..."
uv pip install --python $py -e "$repoDir[ocr]"
Write-Host "Done! Activate with: & '$venvDir\Scripts\Activate.ps1' and verify with 'rea-video --help'."
