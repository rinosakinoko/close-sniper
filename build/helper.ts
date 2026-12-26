import { build, type Drop } from "esbuild";
import fs from "node:fs";
import { inlineMinifyCssPlugin } from "./css-minify-plugin.ts";
import { mkdir } from "node:fs/promises";
import path from "node:path";

/** 全部をエンコードすると文字数がだいぶ長くなるので、最小限エンコードしないとぶっ壊れる文字だけエンコードする*/
export const encodeBookmarklet = (code: string) =>
  "javascript:" + code.replace(/[%\n#"]/g, (c) => encodeURIComponent(c));

export type BuildType = "Lite" | "Default";
export const generateLicenseHeader = (
  buildType: BuildType,
  isDebug?: boolean,
) => {
  const year = new Date().getFullYear();
  const pkg = JSON.parse(fs.readFileSync("./package.json", "utf-8"));

  const bType = buildType === "Default" ? "" : " " + buildType;
  const mode = !!isDebug ? "[DEBUG MODE] " : "";

  return `/*! ${mode}${pkg.name}${bType} v${pkg.version} | MIT License | (c) ${year} rinosakinoko | ${pkg.repository.url.replace("git+", "").replace(/\.git$/, "")} */`;
};

/**
 *
 * @param {*} js string[] - Chrome拡張のcontent_scriptsに指定するjsファイルの配列
 * @returns
 */
export const generateChromeManifestJson = (js: string[]) => {
  const pkg = JSON.parse(fs.readFileSync("./package.json", "utf-8"));
  return JSON.stringify({
    manifest_version: 3,
    name: pkg.name,
    version: pkg.version,
    description: pkg.description,
    permissions: ["activeTab", "storage"],
    content_scripts: [
      {
        matches: ["<all_urls>"],
        js,
        all_frames: true,
        match_about_blank: true,
        run_at: "document_start",
      },
    ],
  });
};

export async function buildBookmarklet(
  entryPoint: string,
  outputPath: string,
  buildType: Exclude<BuildType, "Default">,
  mode?: "release" | "debug",
) {
  const drop: Drop[] = mode === "debug" ? [] : ["console", "debugger"];

  const result = await build({
    entryPoints: [entryPoint],
    bundle: true,
    format: "iife",
    minify: true,
    write: false,
    drop,
    plugins: [inlineMinifyCssPlugin],
    banner: {
      js: generateLicenseHeader(buildType, mode === "debug"),
    },
    legalComments: "none",
  });

  const code = result.outputFiles[0]!.text.replace(/"use strict";/g, "");
  const bml = encodeBookmarklet(code.trim());

  await mkdir(path.dirname(outputPath), { recursive: true });
  fs.writeFileSync(outputPath, bml);
}
