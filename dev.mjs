import { build } from "esbuild";
import fs from "node:fs";
import { inlineMinifyCssPlugin } from "./cssMinifyPlugin.mjs";
import { copyFile } from "node:fs/promises";

fs.mkdirSync("dist", { recursive: true });
fs.mkdirSync("dist/dev", { recursive: true });
fs.mkdirSync("dist/dev/chrome", { recursive: true });

/**********************
 * ブックマークレットのビルド
 * *******************/
async function buildBookmarklet(entryPoint, outputFile) {
  const result = await build({
    entryPoints: [entryPoint],
    bundle: true,
    format: "iife",
    minify: true,
    write: false,
    plugins: [inlineMinifyCssPlugin],
  });

  const code = result.outputFiles[0].text.replace(/"use strict";/g, "");
  const bml = "javascript:" + encodeURIComponent(code.trim());
  fs.writeFileSync(outputFile, bml);
}

const targets = [
  { entry: "src/dev.ts", output: "dist/dev/close-sniper-lite.txt" },
  {
    entry: "src/dev-iframe.ts",
    output: "dist/dev/debug-iframe.txt",
  },
  {
    entry: "src/dev-ui.ts",
    output: "dist/dev/debug-ui.txt",
  },
  {
    entry: "src/debug-close-finder.ts",
    output: "dist/dev/debug-find-close.txt",
  },
];

for (const target of targets) {
  await buildBookmarklet(target.entry, target.output);
}

/**********************
 * Chrome拡張のビルド
 * *******************/
await build({
  entryPoints: ["src/dev.ts"],
  bundle: true,
  format: "iife",
  outfile: "dist/dev/chrome/close-sniper.js",
  plugins: [inlineMinifyCssPlugin],
});
await copyFile("extension/manifest.json", "dist/dev/chrome/manifest.json");
