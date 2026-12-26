import fs from "node:fs";
import { buildBookmarklet, generateChromeManifestJson } from "./helper.ts";

fs.mkdirSync("dist", { recursive: true });
fs.mkdirSync("dist/dev", { recursive: true });

/**********************
 * ブックマークレットのビルド
 * *******************/
fs.mkdirSync("dist/dev/bookmarklet", { recursive: true });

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

console.log("✅️ Release build completed successfully.");
