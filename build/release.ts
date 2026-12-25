import fs from "node:fs";
import {
  buildBookmarklet,
  type BuildType,
  generateChromeManifestJson,
} from "./helper.ts";

fs.mkdirSync("dist", { recursive: true });
fs.mkdirSync("dist/dev", { recursive: true });

/**********************
 * ブックマークレットのビルド
 * *******************/
fs.mkdirSync("dist/dev/bookmarklet", { recursive: true });

const targets: {
  entry: string;
  output: string;
  buildType: Exclude<BuildType, "Default">;
}[] = [
  {
    entry: "src/entry/bml-quick.ts",
    output: "dist/bookmarklet/close-sniper-quick.txt",
    buildType: "Quick",
  },
  {
    entry: "src/entry/bml-lite.ts",
    output: "dist/bookmarklet/close-sniper-lite.txt",
    buildType: "Lite",
  },
];

for (const target of targets) {
  await buildBookmarklet(target.entry, target.output, target.buildType);
}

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
