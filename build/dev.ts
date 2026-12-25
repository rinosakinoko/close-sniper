import { build } from "esbuild";
import fs from "node:fs";
import { inlineMinifyCssPlugin } from "./css-minify-plugin.ts";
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
    output: "dist/dev/bookmarklet/close-sniper-quick.txt",
    buildType: "Quick",
  },
  {
    entry: "src/entry/bml-lite.ts",
    output: "dist/dev/bookmarklet/close-sniper-lite.txt",
    buildType: "Lite",
  },
];

for (const target of targets) {
  await buildBookmarklet(
    target.entry,
    target.output,
    target.buildType,
    "debug",
  );
}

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
});
fs.writeFileSync(
  "dist/dev/chrome/manifest.json",
  generateChromeManifestJson([fileName]),
);

console.log("✅️ Dev build completed successfully.");
