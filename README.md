<div align="center">
  <img src="./docs/screenshot.png" alt="Diff Checker: side-by-side diff of two TypeScript files with character-level highlights" width="800"/>

  # Diff Checker

  **A fast, private diff checker for text, code, JSON and YAML.**

  **Runs 100% offline on your desktop. Nothing you paste ever leaves your machine.**

[![Release](https://img.shields.io/github/v/release/HeyDSN/Diff-Checker?logo=github)](https://github.com/HeyDSN/Diff-Checker/releases)
[![Downloads](https://img.shields.io/github/downloads/HeyDSN/Diff-Checker/total?label=downloads)](https://github.com/HeyDSN/Diff-Checker/releases)
[![Platforms](https://img.shields.io/badge/platform-Windows%20%7C%20macOS%20%7C%20Linux-blue)](#-quick-start)
[![Built with Tauri](https://img.shields.io/badge/built%20with-Tauri%202-24C8DB?logo=tauri)](https://tauri.app/)
[![License](https://img.shields.io/github/license/HeyDSN/Diff-Checker)](./LICENSE)

[🌐 Try Online](https://denisetiawan.id/diff-checker.html) • [⚡ Quick Start](#-quick-start) • [💡 Features](#-key-features) • [🛠 Build From Source](#-build-from-source) • [❓ FAQ](#-frequently-asked-questions)

</div>

---

## 🤔 Why Diff Checker?

Online diff tools are handy, but every config file, log or snippet you paste goes to someone else's server.

- ❌ Your text is uploaded, and you can't see where it ends up
- ❌ Needs an internet connection
- ❌ Ads, accounts and paywalls for basic features

Diff Checker does the same job locally:

- ✅ **No network access at all.** The app is locked down so it can't send anything, even if it wanted to
- ✅ **Fast native desktop app** (a few MB) for Windows, macOS and Linux
- ✅ **Character-level precision**, JSON/YAML awareness and syntax highlighting for 85 languages

---

## ⚡ Quick Start

> **🌐 Just want to try it?** Open **[denisetiawan.id/diff-checker.html](https://denisetiawan.id/diff-checker.html)**. It's the same app running in your browser, and it is locked down the same way: the page cannot send anything, so your text stays on your computer.

**1. Download** the file for your OS from the [latest release](https://github.com/HeyDSN/Diff-Checker/releases/latest):

| OS | File | How to install |
| --- | --- | --- |
| 🪟 Windows 10/11 | `Diff_Checker.exe` | Portable, just run it |
| 🪟 Windows 10/11 | `Diff_Checker_<version>_x64-setup.exe` | Installer |
| 🍎 macOS | `Diff_Checker_<version>_universal.dmg` | Open and drag to Applications (Apple Silicon and Intel) |
| 🐧 Linux | `Diff_Checker_<version>_amd64.AppImage` | `chmod +x` it and run, works on most distros |
| 🐧 Debian, Ubuntu, Mint | `Diff_Checker_<version>_amd64.deb` | `sudo apt install ./Diff_Checker_<version>_amd64.deb` |
| 🐧 Fedora, RHEL, openSUSE | `Diff_Checker-<version>-1.x86_64.rpm` | `sudo dnf install ./Diff_Checker-<version>-1.x86_64.rpm` |

**2. Open it**, paste text into both sides (or drop two files on the window), and the differences show up instantly.

> **Note:** The apps are not code-signed, so your OS warns you the first time you open them. Allow it once as shown below, or [build it yourself](#-build-from-source).
> - **Windows:** SmartScreen says "Windows protected your PC". Click *More info*, then *Run anyway*.
> - **macOS:** if it says the app "is damaged" or "can't be opened", run `xattr -cr "/Applications/Diff Checker.app"` once, or right-click the app and choose *Open*.

---

## 💡 Key Features

| Feature | What It Does | Why It Matters |
| --- | --- | --- |
| 🔍 **Character-level precision** | Smart, Word or Char mode. In Char mode `jk09nm` vs `jl08lm` marks only `k`→`l` and `9n`→`8l` | Spot the one changed character in an ID, hash or token |
| ⚡ **Live diff** | Updates while you type or paste. Prefer to paste first? Turn it off and press *Find difference* | Instant feedback, or a calm two-step flow |
| 🧹 **Ignore whitespace** | Ignores spacing and indentation anywhere in a line, not only at the ends | Reformatted code doesn't drown out real changes |
| 🧩 **JSON / YAML normalize** | Parses both sides, sorts keys and pretty-prints them. Works across JSON vs YAML too | Key order and formatting stop showing up as changes |
| 🎨 **Syntax highlighting** | 85 languages, detected from file name, extension, shebang or content | Diffs of code read like code |
| 📂 **Files, your way** | Open dialog, drag and drop (left/right half, or two files at once), or `diff-checker a.txt b.txt` | Fits whatever you're doing |
| 📋 **Export** | Copy or save the result as a unified `.diff` | Share it in a ticket, PR or chat |
| 🖥 **Two styles** | Modern or Terminal look, each in light, dark or system theme | Matches your setup |
| 🙈 **Focus tools** | Ignore case, hide unchanged lines, wrap lines, split or unified view | See only what matters |

---

## 🔒 Privacy

- The app runs under a strict Content Security Policy that allows **no outbound connections**. The only communication is with the app's own process, to read and save the files you pick.
- Everything is bundled: the Monaco editor, its web worker and the fonts. Nothing is loaded from a CDN.
- Settings (theme, style, options) are stored locally. Your text is never stored or logged.
- No telemetry, no update checks, no accounts.

---

## ⌨️ Keyboard Shortcuts

| Key | Action |
| --- | --- |
| `F7` / `Shift+F7` | Next / previous change |
| `Ctrl+Enter` | Find difference / back to editing (when Live diff is off) |
| `Ctrl+O` / `Ctrl+Shift+O` | Open a file into the left / right side |
| `Ctrl+Shift+C` | Copy the unified diff |
| `Ctrl+Shift+S` | Save the unified diff |
| `Ctrl +` / `Ctrl −` / `Ctrl 0` | Font size up / down / reset |

On macOS, use `Cmd` instead of `Ctrl`.

---

## 🛠 Build From Source

**1. Install the requirements:**

- [Node.js](https://nodejs.org/) 22 or newer
- [pnpm](https://pnpm.io/installation) 11: `npm install -g pnpm@11`
- [Rust](https://rustup.rs/) stable, 1.94 or newer: `rustup update stable`
- The system libraries Tauri needs on your OS:

<details>
<summary><b>🪟 Windows</b></summary>

Install the [Microsoft C++ Build Tools](https://visualstudio.microsoft.com/visual-cpp-build-tools/) with the "Desktop development with C++" workload. WebView2 is already part of Windows 10 and 11.

</details>

<details>
<summary><b>🍎 macOS</b></summary>

```bash
xcode-select --install
```

</details>

<details>
<summary><b>🐧 Debian / Ubuntu</b></summary>

```bash
sudo apt update
sudo apt install libwebkit2gtk-4.1-dev build-essential curl wget file libxdo-dev libssl-dev libayatana-appindicator3-dev librsvg2-dev
```

</details>

<details>
<summary><b>🐧 Fedora</b></summary>

```bash
sudo dnf install webkit2gtk4.1-devel openssl-devel curl wget file libappindicator-gtk3-devel librsvg2-devel libxdo-devel
sudo dnf group install c-development
```

</details>

<details>
<summary><b>🐧 Arch Linux</b></summary>

```bash
sudo pacman -S --needed webkit2gtk-4.1 base-devel curl wget file openssl appmenu-gtk-module libappindicator-gtk3 librsvg xdotool
```

</details>

Other distributions: see the [Tauri prerequisites](https://v2.tauri.app/start/prerequisites/).

**2. Get the code:**

```bash
git clone https://github.com/HeyDSN/Diff-Checker.git
cd Diff-Checker
pnpm install
```

**3. Run or build:**

```bash
pnpm tauri dev       # development mode with hot reload
pnpm tauri build     # release build and installers for your OS
```

Where to find the result:

| OS | Installers in `src-tauri/target/release/bundle/` | Portable app |
| --- | --- | --- |
| 🪟 Windows | `nsis/` (setup .exe), `msi/` | `src-tauri/target/release/diff-checker.exe` |
| 🍎 macOS | `macos/` (.app), `dmg/` | the `.app` itself |
| 🐧 Linux | `appimage/`, `deb/`, `rpm/` | `src-tauri/target/release/diff-checker` or the AppImage |

---

## 🐳 Docker Build (Linux and Windows)

Don't want Rust and the system libraries on your machine? If you have Docker, this builds the Linux packages and the Windows app (cross-compiled with [cargo-xwin](https://github.com/rust-cross/cargo-xwin)) inside a container:

```bash
pnpm release          # writes dist/linux/ and dist/windows/
pnpm release:clean    # removes the Docker builder and its cache (several GB)
```

macOS apps can't be built this way. They need a Mac.

---

## 🧰 Tech Stack

- **App shell:** [Tauri 2](https://tauri.app/) (Rust), using the system webview, so the app stays small
- **UI:** [Svelte 5](https://svelte.dev/) + [Tailwind CSS 4](https://tailwindcss.com/), built with [Vite](https://vite.dev/)
- **Diff engine and editor:** [Monaco Editor](https://microsoft.github.io/monaco-editor/), with build-time patches for the precision modes, full whitespace ignoring and smooth whole-document paste
- **Parsing:** [yaml](https://eemeli.org/yaml/) for YAML, [jsdiff](https://github.com/kpdecker/jsdiff) for `.diff` export

<details>
<summary><b>📁 Project Structure</b></summary>

| Path | What |
| --- | --- |
| `src/lib/App.svelte` | The whole UI: sidebar, toolbar, panes, footer |
| `src/lib/DiffView.svelte` | Monaco diff editor wrapper |
| `src/lib/InputView.svelte` | Plain editors used when Live diff is off |
| `src/lib/monaco.ts`, `src/lib/monaco-entry.js` | Slim Monaco build (no language servers) and editor themes |
| `monaco-patches.js` | Build-time patches to Monaco |
| `src/lib/normalize.ts` | JSON / YAML normalize |
| `src/lib/languages.ts` | Language list and detection |
| `src/lib/files.ts` | File open, save and drag and drop |
| `src-tauri/` | Tauri (Rust) app: file commands, window, bundling |
| `Dockerfile.build`, `scripts/docker-build.sh` | Docker build for Linux and Windows |

</details>

<details>
<summary><b>🎨 Regenerating the App Icon</b></summary>

The source is `src-tauri/icons/app-icon.svg`. After editing it:

```bash
magick -background none -density 96 src-tauri/icons/app-icon.svg -resize 1024x1024 -depth 8 src-tauri/icons/app-icon.png
pnpm tauri icon src-tauri/icons/app-icon.png
cp src-tauri/icons/app-icon.svg src/lib/assets/logo.svg
```

</details>

---

## ❓ Frequently Asked Questions

<details>
<summary><b>🔒 Does it really never connect to the internet?</b></summary>

Yes. The app's Content Security Policy blocks every outbound connection, and there is no update checker or telemetry. The GitHub link in the header is an ordinary link that only does something when you click it.

</details>

<details>
<summary><b>🔤 Why does a changed word sometimes highlight as a whole?</b></summary>

That's the **Smart** precision (VS Code style): when most of a word changed, it highlights the whole word for readability. Switch **Precision** to **Char** in the sidebar to see only the exact characters that differ.

</details>

<details>
<summary><b>🧩 My JSON files show many changes, but the data is the same.</b></summary>

Key order and formatting differ. Pick JSON (or YAML) as the language and press **Normalize**: both sides get sorted and pretty-printed, so only real data changes remain.

</details>

<details>
<summary><b>📦 How big are the files it can handle?</b></summary>

Files up to 50 MB can be opened. Binary files are refused, since a text diff of them isn't useful.

</details>

<details>
<summary><b>🛡 Why does Windows or macOS warn me about the app?</b></summary>

The builds are not code-signed, and they won't be. Allow the app once as shown in [Quick Start](#-quick-start), or build it yourself from this repository so you know exactly what you run.

</details>
