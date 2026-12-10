#!/bin/bash
# Syncs the shared web files into dist/, then bundles with the Tauri CLI.
# ./build.sh        release bundle (Jarvis.app on macOS, the installer on Windows, .AppImage/.deb/.rpm on Linux)
# ./build.sh dev    debug binary only, faster
set -euo pipefail
cd "$(dirname "$0")"
if command -v node >/dev/null 2>&1; then
  node -e "import('./sidecar/repo-map.mjs').then(m => { const r = m.writeRepoMap('../..'); if (r.docSynced) console.log('[docs-sync]', r.docSynced.metaLine); })" || true
fi
EDITION="${JARVIS_UI_EDITION:-both}"
rm -rf dist && mkdir -p dist
cp ../desktop.html dist/
cp -R ../jarvis ../onboarding ../panel dist/
if [ "$EDITION" = "classic" ]; then
  rm -f dist/jarvis/unibody* dist/jarvis/hardware-studio.html
elif [ "$EDITION" = "unibody" ]; then
  rm -f dist/jarvis/12-sidekick.js
fi
if command -v node >/dev/null 2>&1; then
  (cd sidecar && node -e "import('./ui-edition.mjs').then(m => process.stdout.write(m.serializeEditionManifestJs(process.argv[1])))" "$EDITION") > dist/jarvis/edition-manifest.js
fi
../tauri/sidecar/bundle.sh
# Ship a Node.js runtime with the app, for the target being built (--target <triple>, else this machine).
TARGET=""; prev=""; for a in "$@"; do [ "$prev" = "--target" ] && TARGET="$a"; prev="$a"; done
../tauri/sidecar/fetch-node.sh ${TARGET:+"$TARGET"}
# Windows helpers: voice (Parakeet speech on the PC) and hands (windows, capture, UI Automation, OCR); macOS
# builds its Swift twins in build.rs. Linux has the voice helper only (the same Rust one as Windows).
# Always optimised: a debug voice build is far too slow at reading speech.
TRIPLE="${TARGET:-$(rustc -vV | sed -n 's/^host: //p')}"
case "$TRIPLE" in
  *-windows-*)
    mkdir -p src-tauri/binaries
    # ONNX Runtime in the voice helper needs the Visual C++ runtime, which a fresh Windows can lack (#121): it's
    # installed beside the helpers (app-local, as Microsoft allows), copied from this build machine.
    mkdir -p src-tauri/vcruntime
    sys32="$(cygpath -u "${SYSTEMROOT:-C:\\Windows}")/System32"
    for dll in msvcp140.dll msvcp140_1.dll vcruntime140.dll vcruntime140_1.dll; do cp "$sys32/$dll" src-tauri/vcruntime/; done
    for h in voice hands; do
      cargo build --release --locked --manifest-path "src-tauri/$h-win/Cargo.toml" --target "$TRIPLE"
      cp "src-tauri/$h-win/target/$TRIPLE/release/jarvis-$h.exe" "src-tauri/binaries/jarvis-$h-$TRIPLE.exe"
    done ;;
  *-linux-*)
    mkdir -p src-tauri/binaries
    cargo build --release --locked --manifest-path src-tauri/voice-win/Cargo.toml --target "$TRIPLE"
    cp "src-tauri/voice-win/target/$TRIPLE/release/jarvis-voice" "src-tauri/binaries/jarvis-voice-$TRIPLE" ;;
esac
cd src-tauri
# macOS signing: APPLE_SIGNING_IDENTITY if set, else the first Developer ID Application certificate in
# the keychain, else the "Jarvis Self-Signed" certificate (by its SHA-1, so a duplicate import isn't ambiguous), else
# ad-hoc. A stable identity keeps macOS permissions across rebuilds: the designated requirement names the certificate,
# not the build's cdhash. The self-signed one isn't trusted, so `find-identity -v` hides it; it's looked up without -v.
# Tauri signs the app and every externalBin helper with this identity, the hardened runtime and Jarvis.entitlements.
if [ "$(uname)" = "Darwin" ] && [ -z "${APPLE_SIGNING_IDENTITY:-}" ]; then
  APPLE_SIGNING_IDENTITY="$(security find-identity -v -p codesigning 2>/dev/null | sed -n 's/.*"\(Developer ID Application: [^"]*\)".*/\1/p' | head -1)"
  [ -n "$APPLE_SIGNING_IDENTITY" ] || APPLE_SIGNING_IDENTITY="$(security find-identity -p codesigning 2>/dev/null | sed -n 's/^ *[0-9]*) \([0-9A-F]\{40\}\) "Jarvis Self-Signed".*/\1/p' | head -1 || true)"
  export APPLE_SIGNING_IDENTITY="${APPLE_SIGNING_IDENTITY:--}"
fi
# ./build.sh release --target <triple> builds for one target (used by the release workflow).
MODE="${1:-}"; [ $# -gt 0 ] && shift
if [ "$MODE" = "dev" ]; then
  cargo build
  if [[ "$TRIPLE" == *-windows-* ]] && [ -f "target/debug/jarvis.exe" ]; then
    powershell -NoProfile -ExecutionPolicy Bypass -File ../update-desktop-shortcut.ps1 >/dev/null 2>&1 || true
  fi
else
  cargo tauri build ${TAURI_BUNDLES:+--bundles $TAURI_BUNDLES} "$@"
fi
