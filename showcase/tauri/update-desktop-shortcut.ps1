# Creates or updates the Windows Desktop shortcut for Projekt Marvin and Jarvis whenever the app or icon changes.
param(
  [string]$ExePath = (Join-Path $PSScriptRoot 'src-tauri\target\debug\jarvis.exe'),
  [string]$IconPath = (Join-Path $PSScriptRoot 'src-tauri\icons\icon.ico'),
  [string]$ShortcutName = 'Projekt Marvin and Jarvis v0.8 Gemini.lnk'
)
$ErrorActionPreference = 'Stop'
$desktop = [Environment]::GetFolderPath('Desktop')
$staleLnk = Join-Path $desktop 'Projekt Jarvis KI-Hub v0.8 Gemini.lnk'
if (Test-Path $staleLnk) { Remove-Item -Force $staleLnk }
if (-not (Test-Path $ExePath)) {
  $altExe = Join-Path $PSScriptRoot 'src-tauri\.cargo-target\debug\jarvis.exe'
  if (Test-Path $altExe) { $ExePath = $altExe }
}
$lnkPath = Join-Path $desktop $ShortcutName
$ws = New-Object -ComObject WScript.Shell
$sc = $ws.CreateShortcut($lnkPath)
$sc.TargetPath = (Resolve-Path $ExePath).Path
$sc.Arguments = '--panel'
$sc.WorkingDirectory = Split-Path $sc.TargetPath
$sc.IconLocation = ((Resolve-Path $IconPath).Path + ',0')
$sc.Description = 'Projekt Marvin and Jarvis v0.8 Gemini — Multi-KI Desktop Plattform'
$sc.Save()
Write-Output "Updated Desktop shortcut: $lnkPath -> $($sc.TargetPath)"
