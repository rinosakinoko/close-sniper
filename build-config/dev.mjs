import { build } from "esbuild";
import fs from "node:fs";
import { inlineMinifyCssPlugin } from "./css-minify-plugin.mjs";
import {
  encodeBookmarklet,
  generateChromeManifestJson,
  generateLicenseHeader,
} from "./helper.mjs";

fs.mkdirSync("dist", { recursive: true });
fs.mkdirSync("dist/dev", { recursive: true });

/**********************
 * ブックマークレットのビルド
 * *******************/
fs.mkdirSync("dist/dev/bookmarklet", { recursive: true });
async function buildBookmarklet(entryPoint, outputFile) {
  const result = await build({
    entryPoints: [entryPoint],
    bundle: true,
    format: "iife",
    minify: true,
    write: false,
    plugins: [inlineMinifyCssPlugin],
    banner: {
      js: generateLicenseHeader(),
    },
    legalComments: "none",
  });

  const code = result.outputFiles[0].text.replace(/"use strict";/g, "");
  const bml = encodeBookmarklet(code.trim());

  fs.writeFileSync(outputFile, bml);
}

const targets = [
  {
    entry: "src/entry/bml-quick.ts",
    output: "dist/dev/bookmarklet/close-sniper-quick.txt",
  },
  {
    entry: "src/entry/bml-lite.ts",
    output: "dist/dev/bookmarklet/close-sniper-lite.txt",
  },
];

for (const target of targets) {
  await buildBookmarklet(target.entry, target.output);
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
