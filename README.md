<div align="center">
  <img src="public/icons/icon-128.png" width="64" height="64" alt="ChronoRecall Icon" />
  <h1>ChronoRecall</h1>
  <p>
    <a href="./LICENSE"><img src="https://img.shields.io/badge/License-MIT-136DEC.svg" alt="MIT License" /></a>
    <img src="https://img.shields.io/badge/Manifest-V3-0D9488.svg" alt="Manifest V3" />
    <img src="https://img.shields.io/badge/Storage-Local%20IndexedDB-52525B.svg" alt="Local First" />
  </p>
  <p>
    <a href="./README.md"><img src="https://img.shields.io/badge/Language-English-136DEC?style=for-the-badge" alt="English" /></a>
    <a href="./README.zh-CN.md"><img src="https://img.shields.io/badge/%E8%AF%AD%E8%A8%80-%E7%AE%80%E4%BD%93%E4%B8%AD%E6%96%87-64748B?style=for-the-badge" alt="简体中文" /></a>
    <a href="https://gitee.com/julian-chen/chrono-recall"><img src="https://img.shields.io/badge/Mirror-Gitee-C71D23?style=for-the-badge" alt="Gitee Mirror" /></a>
  </p>
</div>

---

## Introduction

ChronoRecall is a lightweight, clean, local-first browser utility for natural language history search.

![ChronoRecall Preview](./docs/preview.jpg)

## Key Features

1. **Out-of-the-Box, Zero Backend**: All history data stays locally in `IndexedDB` with no backend server required.
2. **Offline Ready without API Key, Optional LLM Boost**: Works offline out of the box with built-in time parsing and bilingual search; optionally connect any OpenAI-compatible LLM (DeepSeek, Gemini, Qwen, or local Ollama).
3. **Dual Entry Modes**: Open the full-page workspace with `Ctrl + H`, or toggle the companion side panel with `Alt + H` (or the toolbar icon).
4. **Simple UI & Four Color Schemes**: Clean interface with light/dark mode and four color palettes (Ocean Blue, Minimalist Zinc, Emerald Teal, and Warm Amber).

## Installation

### Option 1: Pre-built Package (Recommended)

1. Download `ChronoRecall-v1.1.0-chrome-edge.zip` from [**GitHub Releases**](https://github.com/2921323707/ChronoRecall/releases) (or [**Gitee Releases**](https://gitee.com/julian-chen/chrono-recall/releases) for mainland China) and unzip it to a local folder.
2. Open `chrome://extensions/` in Chrome (or `edge://extensions/` in Edge).
3. Enable **Developer mode**, click **Load unpacked**, and select the unzipped folder.

### Option 2: Build from Source

```bash
git clone https://github.com/2921323707/ChronoRecall.git
# Or via Gitee mirror: git clone https://gitee.com/julian-chen/chrono-recall.git
cd ChronoRecall
npm install
npm run build
```

Once built, load the `dist` folder as an unpacked extension in your browser.

## Tech Stack

- **Build & Runtime**: Vite + esbuild + TypeScript + Chrome Manifest V3
- **UI Components**: React 18 + Tailwind CSS + `shadcn/ui` (`@radix-ui`, `cmdk`, `lucide-react`)
- **Local Storage & Search**: `Dexie.js` (IndexedDB) + `MiniSearch` + `@mozilla/readability`

## License

Released under the [MIT License](./LICENSE).
