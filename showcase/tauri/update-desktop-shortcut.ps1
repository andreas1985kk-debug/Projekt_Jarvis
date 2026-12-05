# Creates or updates the Windows Desktop shortcut for Projekt Jarvis KI-Hub whenever the app or icon changes.
param(
  [string]$ExePath = (Join-Path $PSScriptRoot 'src-tauri\target\debug\jarvis.exe'),
  [string]$IconPath = (Join-Path $PSScriptRoot 'src-tauri\icons\icon.ico'),
  [string]$ShortcutName = 'Projekt Jarvis KI-Hub v0.8 Gemini.lnk'
)
$ErrorActionPreference = 'Stop'
$desktop = [Environment]::GetFolderPath('Desktop')
$lnkPath = Join-Path $desktop $ShortcutName
$ws = New-Object -ComObject WScript.Shell
$sc = $ws.CreateShortcut($lnkPath)
$sc.TargetPath = (Resolve-Path $ExePath).Path
$sc.Arguments = '--panel'
$sc.WorkingDirectory = Split-Path $sc.TargetPath
$sc.IconLocation = ((Resolve-Path $IconPath).Path + ',0')
$sc.Description = 'Projekt Jarvis KI-Hub v0.8 Gemini — Multi-KI Desktop Plattform'
$sc.Save()
Write-Output "Updated Desktop shortcut: $lnkPath -> $($sc.TargetPath)"
