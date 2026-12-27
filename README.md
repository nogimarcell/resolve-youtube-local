# YouTube Local — DaVinci Resolve Studio Plugin

A free, open-source Workflow Integration plugin (**v0.3.0**) for **DaVinci Resolve Studio** (macOS & Windows) that downloads a single public video link locally via `yt-dlp` + `ffmpeg`, converts it into a Resolve-friendly **MP4 (H.264/AAC)** or **WAV (48 kHz PCM)** file, and imports it directly into the currently selected Media Pool bin.

> **Dependencies installed locally by setup:** Python 3.10+, Node.js 22+, `yt-dlp[default]`, `imageio-ffmpeg` · **License:** MIT · **UI language:** Hungarian

---

## Important Requirements

- **DaVinci Resolve Studio is required.** Workflow Integration Plugins (`Workspace → Workflow Integrations`) are a Studio-only feature and do not run in DaVinci Resolve Free.
- **No third-party binaries included:** Blackmagic Design's proprietary `WorkflowIntegration.node` SDK binary is **not** redistributed here — the installer copies it directly from your local DaVinci Resolve Studio installation.
- **Responsible use:** Only download videos you own or have permission to download. Private videos, logins, browser cookies, live streams, and playlists are intentionally not supported.
- **Live-test status:** Verified end-to-end on **macOS** with **DaVinci Resolve Studio 21.1.1**. The Windows package passes automated tests, though its full installer and live Windows Resolve import have not yet been live-tested.

## Supported Public Video Links

- **YouTube** (`youtube.com`, `youtu.be`, Shorts, Live, Embed)
- **Facebook** (Reel, Watch, `page/videos`)
- **Instagram** (Reel, video post)
- **TikTok** (`tiktok.com`, `vm.tiktok.com`, `vt.tiktok.com`)
- **X / Twitter** (status video links)
- **Vimeo**

For multi-item posts, only the first item is processed.

## Features

- Converts downloads automatically to Resolve-ready **MP4 (H.264 / AAC)** up to `720p`, `1080p`, or `4K` (never upscales), or **audio-only 48 kHz PCM WAV**.
- Preserves Unicode/accented video titles as safe filenames and avoids overwriting existing files (`(2)`, `(3)`, ...).
- One-click **Import** into the active project's selected Media Pool folder + **Reveal in Finder / Explorer**.
- Restores the last downloaded file path after panel restart so you can retry imports without re-downloading.
- Safe cancellation with automatic cleanup of temporary folders.
- Security-hardened Electron panel: strict HTTPS URL allowlist, `shell: false` process spawning, sandboxed renderer (`contextIsolation: true`, `nodeIntegration: false`), strict Content-Security-Policy, and no cookie reading.

## Installation

### macOS (`macos/`)

1. Make sure **Python 3.10+** and **Node.js 22+** are installed.
2. Run `macos/Telepites.command` (or run `bash macos/Telepites.command` in Terminal).
   - Creates an isolated Python venv in `~/Library/Application Support/Resolve YouTube Local/`.
   - Installs `yt-dlp[default]` and `imageio-ffmpeg`.
   - Copies `WorkflowIntegration.node` from your local Resolve SDK and generates `tools.json`.
   - Installs the plugin to `/Library/Application Support/Blackmagic Design/DaVinci Resolve/Workflow Integration Plugins/com.local.resolve.youtube` (asks for macOS admin password).
3. Restart DaVinci Resolve Studio and open **Workspace → Workflow Integrations → YouTube Local**.

### Windows (`windows/`)

1. Make sure **Python 3.10+** and **Node.js 22+** are installed.
2. Run `windows/Telepites.cmd` (launches `windows/install.py`).
3. Restart DaVinci Resolve Studio and open **Workspace → Workflow Integrations → YouTube Local**.

## Running Tests

```bash
# macOS
cd macos && node --test tests/*.test.js

# Windows
cd windows && node --test tests/engine.test.js tests/resolve.test.js tests/windows.test.js && python3 tests/installer_test.py
```

---

## Magyar útmutató

A **YouTube Local** egy ingyenes, nyílt forráskódú (MIT licencű) **DaVinci Resolve Studio** Workflow Integration bővítmény (**v0.3.0**), amely közvetlen, nyilvános videólinkeket helyben letölt (`yt-dlp` + `ffmpeg`), Resolve-barát **MP4 (H.264/AAC)** vagy **48 kHz PCM WAV** formátumra alakít, majd egy kattintással importál az aktív projekt kijelölt Media Pool mappájába.

### Fő jellemzők és feltételek

- **DaVinci Resolve Studio szükséges** (a `Workflow Integrations` funkció az ingyenes Free verzióban nem elérhető).
- Támogatott linkek: **YouTube, Facebook (Reel/Watch/videos), Instagram (Reel/videó), TikTok, X/Twitter, Vimeo**.
- Minőség: `720p`, `1080p`, `4K` MP4 vagy **Csak hang · WAV**. A letöltő nem skálázza fel mesterségesen a felbontást.
- A Blackmagic natív `WorkflowIntegration.node` fájlját és a `tools.json`-t a repó nem tartalmazza — a telepítő helyben másolja és hozza létre őket.
- Nem támogatott: privát videó, bejelentkezés, böngésző-cookie olvasás, élő adás, lejátszási lista. Csak saját vagy letöltésre engedélyezett videókkal használd!
- Telepítés: **macOS**-en `macos/Telepites.command`, **Windows**-on `windows/Telepites.cmd` (Python 3.10+ és Node.js 22+ szükséges).
- Újraindítás után: **Workspace → Workflow Integrations → YouTube Local**.
- Élőben ellenőrizve: **macOS + DaVinci Resolve Studio 21.1.1**. A Windows csomag automatikus tesztjei sikeresek, de a teljes windowsos telepítő- és élő Resolve-próba még hátravan.

### Letöltő frissítése / Eltávolítás

- Ha egy platform változása miatt frissíteni kell a `yt-dlp`-t, futtasd a bővítmény Python-környezetében: `pip install --upgrade 'yt-dlp[default]'`.
- Eltávolítás (macOS, zárt Resolve mellett): töröld a `/Library/Application Support/Blackmagic Design/DaVinci Resolve/Workflow Integration Plugins/com.local.resolve.youtube` és a `~/Library/Application Support/Resolve YouTube Local` mappákat. A letöltött videóid megmaradnak.

## License

Released under the [MIT License](./LICENSE).
