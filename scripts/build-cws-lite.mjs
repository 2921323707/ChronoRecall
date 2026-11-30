import fs from "node:fs";
import path from "node:path";
import { execSync } from "node:child_process";

execSync("npm run build:ui", { stdio: "inherit" });
execSync(
  "npx esbuild src/extension/background.ts --bundle --format=esm --platform=browser --outfile=dist/background.js",
  { stdio: "inherit" }
);

// Remove content.js if present so CWS scanner sees zero content-script scraping code
const contentJsPath = path.resolve("dist/content.js");
if (fs.existsSync(contentJsPath)) {
  fs.unlinkSync(contentJsPath);
}

// Write zero-host-permission CWS Lite manifest
const liteManifest = {
  manifest_version: 3,
  default_locale: "en",
  name: "__MSG_extName__",
  short_name: "ChronoRecall",
  version: "1.1.2",
  description: "__MSG_extDescription__",
  permissions: ["history", "storage", "sidePanel", "favicon"],
  icons: {
    "16": "icons/icon-16.png",
    "32": "icons/icon-32.png",
    "48": "icons/icon-48.png",
    "128": "icons/icon-128.png",
  },
  action: {
    default_title: "__MSG_actionTitle__",
    default_icon: {
      "16": "icons/icon-16.png",
      "32": "icons/icon-32.png",
      "48": "icons/icon-48.png",
    },
  },
  chrome_url_overrides: {
    history: "history.html",
  },
  side_panel: {
    default_path: "sidepanel.html",
  },
  commands: {
    _execute_action: {
      suggested_key: {
        default: "Alt+H",
        mac: "Alt+H",
      },
      description: "__MSG_cmdSidePanelDesc__",
    },
  },
  background: {
    service_worker: "background.js",
    type: "module",
  },
};

fs.writeFileSync(
  path.resolve("dist/manifest.json"),
  JSON.stringify(liteManifest, null, 2),
  "utf8"
);
console.log("Prepared zero-host-permission dist/ for Chrome Web Store (v1.1.2)");
