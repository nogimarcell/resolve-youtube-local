#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")"
SOURCE="$PWD/plugin"
TARGET='/Library/Application Support/Blackmagic Design/DaVinci Resolve/Workflow Integration Plugins/com.local.resolve.youtube'
SDK='/Library/Application Support/Blackmagic Design/DaVinci Resolve/Developer/Workflow Integrations/Examples/SamplePlugin/WorkflowIntegration.node'
RUNTIME="$HOME/Library/Application Support/Resolve YouTube Local"
trap 'echo; echo "Hiba történt. A fenti üzenet alapján javítsd a problémát, majd indítsd újra a telepítőt."; read -r -p "Enter a bezáráshoz… "' ERR
if [ -e "$TARGET" ]; then
  echo "Már létezik telepítés: $TARGET"
  echo 'A telepítő nem írja felül. Frissítés előtt nevezd át vagy távolítsd el ezt a bővítménymappát.'
  exit 1
fi
[ -f "$SDK" ] || { echo 'Nem található a Resolve Workflow Integration SDK.'; exit 1; }
PYTHON=$(command -v python3 || true)
[ -n "$PYTHON" ] || { echo 'Python 3.10 vagy újabb szükséges: https://www.python.org/downloads/macos/'; exit 1; }
"$PYTHON" -c 'import sys; assert sys.version_info >= (3,10), "Python 3.10 vagy újabb szükséges"'
NODE=$(command -v node || true)
for candidate in /opt/homebrew/bin/node /usr/local/bin/node; do
  if [ -z "$NODE" ] && [ -x "$candidate" ]; then NODE="$candidate"; fi
done
[ -n "$NODE" ] || { echo 'Node.js 22 vagy újabb szükséges: https://nodejs.org/'; exit 1; }
"$NODE" -e 'if(Number(process.versions.node.split(".")[0])<22) process.exit(1)'
echo 'Letöltőeszközök telepítése elkülönített Python-környezetbe…'
mkdir -p "$RUNTIME"
"$PYTHON" -m venv "$RUNTIME/venv"
"$RUNTIME/venv/bin/python3" -m pip install --upgrade 'yt-dlp[default]' imageio-ffmpeg
"$RUNTIME/venv/bin/python3" -m pip freeze > "$RUNTIME/installed-versions.txt"
FFMPEG=$("$RUNTIME/venv/bin/python3" -c 'import imageio_ffmpeg; print(imageio_ffmpeg.get_ffmpeg_exe())')
mkdir -p "$RUNTIME/bin"
ln -sfn "$FFMPEG" "$RUNTIME/bin/ffmpeg"
FFMPEG="$RUNTIME/bin/ffmpeg"
"$FFMPEG" -version
STAGING=$(mktemp -d)
trap 'rm -rf "$STAGING"' EXIT
cp -R "$SOURCE/." "$STAGING/"
cp "$SDK" "$STAGING/WorkflowIntegration.node"
"$RUNTIME/venv/bin/python3" - "$STAGING/tools.json" "$RUNTIME/venv/bin/python3" "$FFMPEG" "$NODE" <<'PY'
import sys, json
with open(sys.argv[1], 'w') as f:
    json.dump(dict(zip(('python','ffmpeg','node'),sys.argv[2:])),f,indent=2)
PY
echo 'A Resolve rendszerbővítmény-mappájába másoláshoz macOS-adminisztrátori jelszó szükséges.'
sudo mkdir -p "$(dirname "$TARGET")"
sudo mkdir "$TARGET"
sudo cp -R "$STAGING/." "$TARGET/"
echo 'Kész. Indítsd újra a Resolve-ot, majd: Workspace → Workflow Integrations → YouTube Local.'
read -r -p 'Enter a bezáráshoz… '
