<#
.SYNOPSIS
  Creates an isolated Python 3.12 virtual environment (.venv-tts) for the
  Antigravity 3D Shorts Studio Gemini TTS & local alignment infrastructure,
  without modifying global Python packages or .venv-rea.
#>
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$venvDir = Join-Path $root '.venv-tts'
$reqFile = Join-Path $root 'tts\requirements.txt'

if (-not (Test-Path $reqFile)) {
  throw "Requirements file not found at $reqFile"
}

if (-not (Test-Path (Join-Path $venvDir 'Scripts\python.exe'))) {
  Write-Host "Creating isolated venv at $venvDir (Python 3.12) ..."
  uv venv $venvDir --python 3.12
}

$py = Join-Path $venvDir 'Scripts\python.exe'
Write-Host "Installing TTS dependencies from $reqFile into $venvDir ..."
uv pip install --python $py -r $reqFile

Write-Host "Checking dependency consistency ..."
uv pip check --python $py

Write-Host "Done! Run unit tests with: & '$py' -m pytest tests/test_tts_infrastructure.py -v"
