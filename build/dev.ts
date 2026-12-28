import { build } from "esbuild";
import fs from "node:fs";
import { inlineMinifyCssPlugin } from "./css-minify-plugin.ts";
import {
  buildBookmarklet,
  generateLicenseHeader,
  packageJsonCheck,
} from "./helper.ts";
import { generateChromeManifestJson } from "./chromeManifest.ts";
import { generateMainUserscriptHeader } from "./userscriptsHeader.ts";

packageJsonCheck();

fs.mkdirSync("dist", { recursive: true });
fs.mkdirSync("dist/dev", { recursive: true });

/**********************
 * ブックマークレットのビルド
 * *******************/
fs.mkdirSync("dist/dev/bookmarklet", { recursive: true });

await buildBookmarklet(
  "src/entry/lite.ts",
  "dist/dev/bookmarklet/close-sniper-lite.txt",
  "debug",
);

/**********************
 * Chrome拡張のビルド
 * *******************/
fs.mkdirSync("dist/dev/chrome", { recursive: true });

const fileName = "close-sniper.js";
await build({
  entryPoints: ["src/entry/chrome.ts"],
  bundle: true,
  format: "iife",
  outfile: `dist/dev/chrome/${fileName}`,
  plugins: [inlineMinifyCssPlugin],
  banner: {
    js: generateLicenseHeader("Elite (Chrome Extension)", true),
  },
});
fs.writeFileSync(
  "dist/dev/chrome/manifest.json",
  generateChromeManifestJson([fileName]),
);

/**********************
 * iOS Userscriptsのビルド
 * *******************/
fs.mkdirSync("dist/dev/ios-userscripts", { recursive: true });
await build({
  entryPoints: ["src/entry/ios-userscripts.ts"],
  bundle: true,
  format: "iife",
  outfile: `dist/dev/ios-userscripts/${fileName}`,
  plugins: [inlineMinifyCssPlugin],
  banner: {
    js: generateMainUserscriptHeader(true),
  },
});

console.log("✅️ Dev build completed successfully.");
