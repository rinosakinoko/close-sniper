import { build } from "esbuild";
import fs from "node:fs";
import { inlineMinifyCssPlugin } from "./css-minify-plugin.ts";
import {
  encodeBookmarklet,
  generateChromeManifestJson,
  generateLicenseHeader,
} from "./helper.ts";

fs.mkdirSync("dist", { recursive: true });
fs.mkdirSync("dist/dev", { recursive: true });

/**********************
 * ブックマークレットのビルド
 * *******************/
fs.mkdirSync("dist/dev/bookmarklet", { recursive: true });
async function buildBookmarklet(entryPoint: string, outputFile: string) {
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

const targets: { entry: string; output: string }[] = [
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
