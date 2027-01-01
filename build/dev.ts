import { build } from "esbuild";
import fs from "node:fs";
import { inlineMinifyCssPlugin } from "./css-minify-plugin.ts";
import {
  buildBookmarklet,
  generateLicenseHeader,
  packageJsonCheck,
} from "./helper.ts";
import { generateChromeManifestJson } from "./chromeManifest.ts";
import {
  generateMainUserscriptHeader,
  generateMainUserscriptMeta,
} from "./userscriptsHeader.ts";
import pkg from "../package.json" with { type: "json" };

console.log("==========================================");
console.log("🚀 Dev build started...");

packageJsonCheck();

fs.mkdirSync("dist", { recursive: true });
fs.mkdirSync("dist/dev", { recursive: true });

/**********************
 * ブックマークレットのビルド
 * *******************/
fs.mkdirSync("dist/dev/bookmarklet", { recursive: true });
fs.cpSync("LICENSE", "dist/dev/bookmarklet/LICENSE");

await buildBookmarklet(
  "src/entry/lite.ts",
  `dist/dev/bookmarklet/${pkg.name}-lite.txt`,
  "debug",
);

/**********************
 * Chrome拡張のビルド
 * *******************/
fs.mkdirSync("dist/dev/chrome", { recursive: true });
fs.cpSync("assets/icons", "dist/dev/chrome/icons", {
  recursive: true,
  filter: (src) => fs.statSync(src).isDirectory() || src.endsWith(".png"),
});
fs.cpSync("LICENSE", "dist/dev/chrome/LICENSE");

await build({
  entryPoints: ["src/entry/chrome.ts"],
  bundle: true,
  format: "iife",
  outfile: `dist/dev/chrome/${pkg.name}.js`,
  plugins: [inlineMinifyCssPlugin],
  banner: {
    js: generateLicenseHeader("Elite (Chrome Extension)", true),
  },
});

await build({
  entryPoints: ["src/entry/chrome-background.ts"],
  bundle: true,
  format: "iife",
  outfile: "dist/dev/chrome/background.js",
  charset: "utf8",
});
fs.writeFileSync(
  "dist/dev/chrome/manifest.json",
  generateChromeManifestJson([`${pkg.name}.js`]),
);

/**********************
 * iOS Userscriptsのビルド
 * *******************/
fs.mkdirSync("dist/dev/ios-userscripts", { recursive: true });
fs.cpSync("LICENSE", "dist/dev/ios-userscripts/LICENSE");
await build({
  entryPoints: ["src/entry/ios-userscripts.ts"],
  bundle: true,
  format: "iife",
  outfile: `dist/dev/ios-userscripts/${pkg.name}.user.js`,
  plugins: [inlineMinifyCssPlugin],
  banner: {
    js: generateMainUserscriptHeader(true),
  },
});

fs.writeFileSync(
  `dist/dev/ios-userscripts/${pkg.name}.meta.js`,
  generateMainUserscriptMeta(),
);

console.log("✅️ Dev build completed successfully.");
console.log("==========================================");
