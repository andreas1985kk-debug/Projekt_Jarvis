// Windows-specific app, URI, folder and alias resolution for the `open` tool.
import { execFile } from 'node:child_process';

const BROWSER_RE = /^(browser|web browser|my browser|standardbrowser|default browser)$/i;

const WIN_ALIASES = new Map([
  ['settings', 'ms-settings:'],
  ['windows settings', 'ms-settings:'],
  ['system settings', 'ms-settings:'],
  ['einstellungen', 'ms-settings:'],
  ['windows einstellungen', 'ms-settings:'],
  ['systemeinstellungen', 'ms-settings:'],
  ['files', 'explorer.exe'],
  ['file explorer', 'explorer.exe'],
  ['windows explorer', 'explorer.exe'],
  ['datei-explorer', 'explorer.exe'],
  ['datei explorer', 'explorer.exe'],
  ['explorer', 'explorer.exe'],
  ['calculator', 'calc.exe'],
  ['rechner', 'calc.exe'],
  ['taschenrechner', 'calc.exe'],
  ['notes', 'notepad.exe'],
  ['notepad', 'notepad.exe'],
  ['editor', 'notepad.exe'],
  ['paint', 'mspaint.exe'],
  ['snipping tool', 'SnippingTool.exe'],
  ['ausschneiden', 'SnippingTool.exe'],
  ['chrome', 'chrome'],
  ['google chrome', 'chrome'],
  ['edge', 'msedge'],
  ['microsoft edge', 'msedge'],
  ['libreoffice', 'soffice.exe'],
  ['libre office', 'soffice.exe'],
  ['libreoffice writer', 'swriter.exe'],
  ['writer', 'swriter.exe'],
  ['libreoffice calc', 'scalc.exe'],
  ['calc', 'scalc.exe'],
  ['libreoffice impress', 'simpress.exe'],
  ['impress', 'simpress.exe'],
  ['word', 'winword.exe'],
  ['microsoft word', 'winword.exe'],
  ['excel', 'excel.exe'],
  ['microsoft excel', 'excel.exe'],
  ['powerpoint', 'powerpnt.exe'],
  ['microsoft powerpoint', 'powerpnt.exe'],
  ['outlook', 'outlook.exe'],
  ['google docs', 'https://docs.google.com'],
  ['google sheets', 'https://sheets.google.com'],
  ['google slides', 'https://slides.google.com'],
  ['google drive', 'https://drive.google.com'],
]);

/** Resolve common German/English Windows app names to their reliable URI or executable before checkOpen. */
export function resolveWinTarget(target) {
  const raw = String(target ?? '').trim();
  if (!raw || /[\\/]/.test(raw) || /^[a-z][a-z0-9+.-]*:/i.test(raw)) return raw;
  return WIN_ALIASES.get(raw.toLowerCase()) ?? raw;
}

/** Normalize optional `app` argument for `winOpen` (e.g. "browser" uses default browser). */
export function resolveWinApp(app) {
  const raw = String(app ?? '').trim();
  if (!raw || BROWSER_RE.test(raw)) return '';
  return WIN_ALIASES.get(raw.toLowerCase()) ?? raw;
}

const START_FALLBACK_NAMES = new Map([
  ['swriter.exe', 'LibreOffice Writer'],
  ['scalc.exe', 'LibreOffice Calc'],
  ['simpress.exe', 'LibreOffice Impress'],
  ['soffice.exe', 'LibreOffice'],
  ['winword.exe', 'Word'],
  ['excel.exe', 'Excel'],
  ['powerpnt.exe', 'PowerPoint'],
  ['outlook.exe', 'Outlook'],
  ['msedge', 'Microsoft Edge'],
  ['chrome', 'Google Chrome'],
]);

// Lookup order for app names: direct Start-Process -> Registry App Paths -> Start Menu .lnk -> Get-StartApps -> AppsFolder.
export const WIN_OPEN_SCRIPT = `
$findApp = {
  param([string]$n)
  $w = [WildcardPattern]::Escape($n)
  foreach ($rk in @('HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\App Paths', 'HKLM:\\Software\\Microsoft\\Windows\\CurrentVersion\\App Paths')) {
    if (Test-Path $rk) {
      $hit = Get-ChildItem -Path $rk -ErrorAction SilentlyContinue | Where-Object { $_.PSChildName -eq $n -or $_.PSChildName -eq ($n + '.exe') -or $_.PSChildName -like ($w + '*') } | Select-Object -First 1
      if ($hit) {
        $rawP = (Get-ItemProperty $hit.PSPath -ErrorAction SilentlyContinue).'(default)'
        if ($rawP) {
          $p = [Environment]::ExpandEnvironmentVariables(($rawP.Trim() -replace '^["\\x27]|["\\x27]$', ''))
          if ($p -and (Test-Path $p)) { return $p }
        }
      }
    }
  }
  $menus = @((Join-Path $env:APPDATA 'Microsoft\\Windows\\Start Menu\\Programs'), (Join-Path $env:ProgramData 'Microsoft\\Windows\\Start Menu\\Programs'))
  foreach ($m in $menus) {
    if (Test-Path $m) {
      $lnk = Get-ChildItem -Path $m -Filter '*.lnk' -Recurse -ErrorAction SilentlyContinue | Where-Object { $_.BaseName -eq $n -or $_.BaseName -like ($w + '*') -or $_.BaseName -like ('*' + $w + '*') } | Select-Object -First 1
      if ($lnk) { return $lnk.FullName }
    }
  }
  $all = @(Get-StartApps -ErrorAction SilentlyContinue)
  $a = $all | Where-Object { $_.Name -eq $n } | Select-Object -First 1
  if (-not $a) { $a = $all | Where-Object { $_.Name -like ($w + '*') } | Select-Object -First 1 }
  if (-not $a) { $a = $all | Where-Object { $_.Name -like ('*' + $w + '*') } | Select-Object -First 1 }
  if ($a) { return ('shell:AppsFolder\\' + $a.AppID) }
  return $null
}
try {
  if ($env:JARVIS_OPEN_APP) {
    if ($env:JARVIS_OPEN -match '"') { throw 'Invalid target quote' }
    $appPath = $env:JARVIS_OPEN_APP
    if (-not (Get-Command $appPath -ErrorAction SilentlyContinue) -and -not (Test-Path $appPath)) {
      $found = & $findApp $appPath
      if (-not $found -and $env:JARVIS_OPEN_APP_FALLBACK) { $found = & $findApp $env:JARVIS_OPEN_APP_FALLBACK }
      if ($found) { $appPath = $found }
    }
    Start-Process -FilePath $appPath -ArgumentList ('"' + $env:JARVIS_OPEN + '"') -ErrorAction Stop
  } else {
    Start-Process -FilePath $env:JARVIS_OPEN -ErrorAction Stop
  }
} catch {
  $e = $_; $n = $env:JARVIS_OPEN; $res = $null
  if (-not $env:JARVIS_OPEN_APP -and $n -notmatch '[\\\\/:]') {
    $res = & $findApp $n
    if (-not $res -and $env:JARVIS_OPEN_FALLBACK) { $res = & $findApp $env:JARVIS_OPEN_FALLBACK }
  }
  if ($res) { Start-Process -FilePath $res -ErrorAction Stop } else { [Console]::Error.WriteLine('Unable to find application: ' + $e.Exception.Message); exit 1 }
}
`.trim();

/** Launch a target (or target in a specific app) on Windows without shell parsing bugs. */
export function winOpen(target, app = '') {
  const resolvedTarget = resolveWinTarget(target);
  const resolvedApp = resolveWinApp(app);
  const fallbackTarget = START_FALLBACK_NAMES.get(resolvedTarget.toLowerCase()) ?? '';
  const fallbackApp = START_FALLBACK_NAMES.get(resolvedApp.toLowerCase()) ?? '';
  return new Promise((res) => {
    execFile(
      'powershell',
      ['-NoProfile', '-NonInteractive', '-Command', WIN_OPEN_SCRIPT],
      {
        maxBuffer: 8 << 20,
        timeout: 60_000,
        windowsHide: true,
        env: {
          ...process.env,
          JARVIS_OPEN: resolvedTarget,
          JARVIS_OPEN_APP: resolvedApp,
          JARVIS_OPEN_FALLBACK: fallbackTarget,
          JARVIS_OPEN_APP_FALLBACK: fallbackApp,
        },
      },
      (err, stdout, stderr) => res({ err, stdout: String(stdout), stderr: String(stderr) }),
    );
  });
}
