import fs from "node:fs";
import {
  buildBookmarklet,
  generateLicenseHeader,
  packageJsonCheck,
} from "./helper.ts";
import { build } from "esbuild";
import { inlineMinifyCssPlugin } from "./css-minify-plugin.ts";
import { generateChromeManifestJson } from "./chromeManifest.ts";
import {
  generateMainUserscriptHeader,
  generateMainUserscriptMeta,
} from "./userscriptsHeader.ts";
import pkg from "../package.json" with { type: "json" };

console.log("==========================================");
console.log("🚀 Release build started...");

packageJsonCheck();

fs.mkdirSync("dist", { recursive: true });

/**********************
 * ブックマークレットのビルド
 * *******************/
fs.mkdirSync("dist/bookmarklet", { recursive: true });
fs.cpSync("LICENSE", "dist/bookmarklet/LICENSE");

await buildBookmarklet(
  "src/entry/lite.ts",
  "dist/bookmarklet/close-sniper-lite.txt",
);

/**********************
 * Chrome拡張のビルド
 * *******************/
fs.mkdirSync("dist/chrome", { recursive: true });

fs.cpSync("assets/icons", "dist/chrome/icons", {
  recursive: true,
  filter: (src) => fs.statSync(src).isDirectory() || src.endsWith(".png"),
});
fs.cpSync("LICENSE", "dist/chrome/LICENSE");

fs.writeFileSync(
  "dist/chrome/manifest.json",
  generateChromeManifestJson([`${pkg.name}.js`]),
);
fs.mkdirSync("dist/chrome", { recursive: true });
await build({
  entryPoints: ["src/entry/chrome.ts"],
  bundle: true,
  format: "iife",
  outfile: `dist/chrome/${pkg.name}.js`,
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

await build({
  entryPoints: ["src/entry/chrome-background.ts"],
  bundle: true,
  format: "iife",
  outfile: "dist/chrome/background.js",
  charset: "utf8",
});
fs.writeFileSync(
  "dist/chrome/manifest.json",
  generateChromeManifestJson([`${pkg.name}.js`]),
);

/**********************
 * iOS Userscriptsのビルド
 * *******************/
fs.mkdirSync("dist/ios-userscripts", { recursive: true });
fs.cpSync("LICENSE", "dist/ios-userscripts/LICENSE");
await build({
  entryPoints: ["src/entry/ios-userscripts.ts"],
  bundle: true,
  format: "iife",
  outfile: `dist/ios-userscripts/${pkg.name}.user.js`,
  plugins: [inlineMinifyCssPlugin],
  minify: true,
  drop: ["console", "debugger"],
  banner: {
    js: generateMainUserscriptHeader(),
  },
});

fs.writeFileSync(
  `dist/ios-userscripts/${pkg.name}.meta.js`,
  generateMainUserscriptMeta(),
);

console.log("✅️ Release build completed successfully.");
console.log("==========================================");
