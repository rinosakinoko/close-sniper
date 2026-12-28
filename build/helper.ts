import { build, type Drop } from "esbuild";
import fs from "node:fs";
import { inlineMinifyCssPlugin } from "./css-minify-plugin.ts";
import { mkdir } from "node:fs/promises";
import path from "node:path";
import pkg from "../package.json" with { type: "json" };

/** 全部をエンコードすると文字数がだいぶ長くなるので、最小限エンコードしないとぶっ壊れる文字だけエンコードする*/
export const encodeBookmarklet = (code: string) =>
  "javascript:" + code.replace(/[%\n#"]/g, (c) => encodeURIComponent(c));

export type BuildType =
  | "Lite"
  | "Elite (Chrome Extension)"
  | "Elite (iOS Userscripts)"
  | "Elite Hook (iOS Userscripts)";
export const generateLicenseHeader = (
  buildType: BuildType,
  isDebug: boolean = false,
) => {
  const year = new Date().getFullYear();

  const mode = isDebug ? "[DEBUG MODE] " : "";

  return `/*! ${mode}${pkg.displayName} ${buildType} v${pkg.version} | MIT License | (c) ${year} rinosakinoko | ${pkg.repository.url.replace("git+", "").replace(/\.git$/, "")} */`;
};

export async function buildBookmarklet(
  entryPoint: string,
  outputPath: string,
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
      js: generateLicenseHeader("Lite", mode === "debug"),
    },
    legalComments: "none",
  });

  const code = result.outputFiles[0]!.text.replace(/"use strict";/g, "");
  const bml = encodeBookmarklet(code.trim());

  await mkdir(path.dirname(outputPath), { recursive: true });
  fs.writeFileSync(outputPath, bml);
}

export function packageJsonCheck() {
  if (!/^\d+(\.\d+){0,3}$/.test(pkg.version))
    throw new Error(`version が Chrome の形式ではありません: ${pkg.version}`);
  if (pkg.description.length > 132)
    throw new Error("description が 132 文字を超えています");
}
