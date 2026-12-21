import { readFile, writeFile } from "node:fs/promises";
import { build } from "esbuild";
import { inlineMinifyCssPlugin } from "./cssMinifyPlugin.mjs";
import fs from "node:fs";
import { copyFile } from "node:fs/promises";

fs.mkdirSync("dist", { recursive: true });
fs.mkdirSync("dist/chrome", { recursive: true });

const header = `// ==UserScript==
// @name         CloseSniper
// @match        *://*/*
// @run-at       document-idle
// ==/UserScript==`;

/*****
 *  ユーザースクリプトのビルド
 * >>>>>
 */
// await build({
//   entryPoints: ["src/userscript.ts"],
//   bundle: true,
//   format: "iife", // 即時関数でラップする設定
//   target: "es2020", // iOS 15のSafariでも動く範囲
//   banner: { js: header },
//   outfile: "dist/close-sniper.user.js",
//   plugins: [inlineMinifyCssPlugin],
// });
/*****
 *  ユーザースクリプトのビルド
 * <<<<<
 */

/*****
 *  ブックマークレットのビルド
 * >>>>>
 */
const lite = await build({
  entryPoints: ["src/dev.ts"],
  bundle: true,
  format: "iife",
  banner: {
    js: "javascript:",
  },
  minify: true, // 余白の消去・変数の短縮化などを行う
  write: false,
  plugins: [inlineMinifyCssPlugin],
});

const code = lite.outputFiles[0].text.replace(/"use strict";/g, "");
const bml = "javascript:" + encodeURIComponent(code.trim());
fs.writeFileSync("dist/close-sniper-lite.txt", bml);

/*****
 *  ブックマークレットのビルド
 * <<<<<
 */

/**********************
 * Chrome拡張のビルド
 * *******************/
// await build({
//   entryPoints: ["src/chrome.ts"],
//   bundle: true,
//   format: "iife",
//   outfile: "dist/chrome/close-sniper.js",
//   plugins: [inlineMinifyCssPlugin],
// });
await copyFile("extension/manifest.json", "dist/chrome/manifest.json");
