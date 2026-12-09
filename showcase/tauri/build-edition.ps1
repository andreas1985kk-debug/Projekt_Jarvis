# Modular Windows Edition Builder for Projekt Jarvis KI-Hub
# Usage:
#   powershell -NoProfile -ExecutionPolicy Bypass -File showcase\tauri\build-edition.ps1 -Edition both
#   powershell -NoProfile -ExecutionPolicy Bypass -File showcase\tauri\build-edition.ps1 -Edition unibody
#   powershell -NoProfile -ExecutionPolicy Bypass -File showcase\tauri\build-edition.ps1 -Edition classic
param(
  [ValidateSet('both', 'unibody', 'classic')]
  [string]$Edition = 'both',
  [switch]$Dev,
  [switch]$SkipCargo
)

$ErrorActionPreference = 'Stop'
$TauriDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$ShowcaseDir = Split-Path -Parent $TauriDir
$DistDir = Join-Path $TauriDir 'dist'
$SidecarDir = Join-Path $TauriDir 'sidecar'

Write-Host "==> Preparing modular Jarvis dist (Edition: $Edition)"
if (Test-Path $DistDir) { Remove-Item -Recurse -Force $DistDir }
New-Item -ItemType Directory -Force -Path $DistDir | Out-Null

Copy-Item -Force (Join-Path $ShowcaseDir 'desktop.html') (Join-Path $DistDir 'desktop.html')
Copy-Item -Recurse -Force (Join-Path $ShowcaseDir 'jarvis') (Join-Path $DistDir 'jarvis')
Copy-Item -Recurse -Force (Join-Path $ShowcaseDir 'onboarding') (Join-Path $DistDir 'onboarding')
Copy-Item -Recurse -Force (Join-Path $ShowcaseDir 'panel') (Join-Path $DistDir 'panel')

# Prune exclusive visual assets when building a single-edition installer
if ($Edition -eq 'classic') {
  Get-ChildItem -Path (Join-Path $DistDir 'jarvis') -Filter 'unibody*' -ErrorAction SilentlyContinue | Remove-Item -Force
  Remove-Item -Force (Join-Path $DistDir 'jarvis\hardware-studio.html') -ErrorAction SilentlyContinue
} elseif ($Edition -eq 'unibody') {
  # Classic sprite assets only needed when classic edition is included; core logic modules remain intact.
  Remove-Item -Force (Join-Path $DistDir 'jarvis\12-sidekick.js') -ErrorAction SilentlyContinue
}

$env:JARVIS_UI_EDITION = $Edition
Push-Location $SidecarDir
try {
  $manifestCode = node -e "import('./ui-edition.mjs').then(m => console.log(m.serializeEditionManifestJs(process.argv[1])))" $Edition
  if ($LASTEXITCODE -ne 0 -or -not $manifestCode) { throw "edition-manifest generation failed" }
  [IO.File]::WriteAllText((Join-Path $DistDir 'jarvis\edition-manifest.js'), "$manifestCode`n", [Text.UTF8Encoding]::new($false))
  Write-Host "==> Building sidecar bundle"
  $bashExe = Join-Path $env:ProgramFiles 'Git\bin\bash.exe'
  if (-not (Test-Path $bashExe)) { $bashExe = (Get-Command bash -ErrorAction Stop).Source }
  & $bashExe -lc "JARVIS_UI_EDITION='$Edition' ./bundle.sh"
  if ($LASTEXITCODE -ne 0) { throw "sidecar bundle.sh failed" }
  cmd /c "npm.cmd run docs:sync"
  if ($LASTEXITCODE -ne 0) { throw "docs:sync failed" }
} finally {
  Pop-Location
}

if (-not $SkipCargo) {
  Push-Location (Join-Path $TauriDir 'src-tauri')
  try {
    $args = @('build')
    if (-not $Dev) { $args += '--release' }
    Write-Host "==> Running cargo $($args -join ' ')"
    cargo @args
    if ($LASTEXITCODE -ne 0) { throw "cargo build failed" }
  } finally {
    Pop-Location
  }
  $shortcutScript = Join-Path $TauriDir 'update-desktop-shortcut.ps1'
  if (Test-Path $shortcutScript) {
    powershell -NoProfile -ExecutionPolicy Bypass -File $shortcutScript
    if ($LASTEXITCODE -ne 0) { Write-Warning "Desktop shortcut update exited with $LASTEXITCODE" }
  }
}

Write-Host "==> Modular build complete for Edition '$Edition'."
