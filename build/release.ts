import fs from "node:fs";
import {
  buildBookmarklet,
  generateLicenseHeader,
  packageJsonCheck,
} from "./helper.ts";
import { build } from "esbuild";
import { inlineMinifyCssPlugin } from "./css-minify-plugin.ts";
import { generateChromeManifestJson } from "./chromeManifest.ts";
import { generateMainUserscriptHeader } from "./userscriptsHeader.ts";

packageJsonCheck();

fs.mkdirSync("dist", { recursive: true });

/**********************
 * ブックマークレットのビルド
 * *******************/
fs.mkdirSync("dist/bookmarklet", { recursive: true });

await buildBookmarklet(
  "src/entry/lite.ts",
  "dist/bookmarklet/close-sniper-lite.txt",
);

/**********************
 * Chrome拡張のビルド
 * *******************/
fs.mkdirSync("dist/chrome", { recursive: true });
const fileName = "close-sniper.js";
fs.writeFileSync(
  "dist/chrome/manifest.json",
  generateChromeManifestJson([fileName]),
);
fs.mkdirSync("dist/chrome", { recursive: true });
await build({
  entryPoints: ["src/entry/chrome.ts"],
  bundle: true,
  format: "iife",
  outfile: `dist/chrome/${fileName}`,
  plugins: [inlineMinifyCssPlugin],
  charset: "utf8", // 日本語を \uXXXX にせずそのまま出力
  minifyWhitespace: true, // 改行や余分なスペースだけ消す
  minifySyntax: true, // 構文の最適化は行う
  minifyIdentifiers: false, // 関数名・変数名はそのまま残す
  drop: ["console", "debugger"],
  banner: {
    js: generateLicenseHeader("Elite (Chrome Extension)"),
  },
});
fs.writeFileSync(
  "dist/chrome/manifest.json",
  generateChromeManifestJson([fileName]),
);

/**********************
 * iOS Userscriptsのビルド
 * *******************/
fs.mkdirSync("dist/ios-userscripts", { recursive: true });
await build({
  entryPoints: ["src/entry/ios-userscripts.ts"],
  bundle: true,
  format: "iife",
  outfile: `dist/ios-userscripts/${fileName}`,
  plugins: [inlineMinifyCssPlugin],
  minify: true,
  banner: {
    js: generateMainUserscriptHeader(),
  },
});

console.log("✅️ Release build completed successfully.");
