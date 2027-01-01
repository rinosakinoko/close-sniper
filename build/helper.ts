import { build, type Drop } from "esbuild";
import fs from "node:fs";
import { inlineMinifyCssPlugin } from "./css-minify-plugin.ts";
import { mkdir } from "node:fs/promises";
import path from "node:path";
import pkg from "../package.json" with { type: "json" };
import { minify } from "terser";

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
  const esbuilded = result.outputFiles[0];
  if (!esbuilded) throw new Error("esbuild の出力が空です");
  const { code } = await minify(esbuilded.text, {
    ecma: 2022,
    compress: { passes: 3 },
    mangle: true,
    format: { comments: /^!/, quote_style: 1 },
  });
  if (!code) throw new Error("terser の出力が空です");

  const bml = encodeBookmarklet(code.trim());

  checkBookmarkletSize(bml);

  await mkdir(path.dirname(outputPath), { recursive: true });
  fs.writeFileSync(outputPath, bml);
}

export function packageJsonCheck() {
  if (!/^\d+(\.\d+){0,3}$/.test(pkg.version))
    throw new Error(`version が Chrome の形式ではありません: ${pkg.version}`);
  if (pkg.description.length > 132)
    throw new Error("description が 132 文字を超えています");
}

/** 変換後の長さがこれを超えたら警告する(Firefoxなどの上限は 65,536 バイト) */
const BOOKMARKLET_WARN_BYTES = 50_000;
const BOOKMARKLET_MAX_BYTES = 65_536;

/** ブックマークレットが長くなりすぎていないか調べ、変換後のバイト数を返す */
export function checkBookmarkletSize(bookmarklet: string): number {
  const maxB = BOOKMARKLET_MAX_BYTES.toLocaleString("en-US");
  const warnB = BOOKMARKLET_WARN_BYTES.toLocaleString("en-US");
  // URLとして読み込むと、日本語などが %E3%81%82 の形に変換される。
  // 変換後は半角文字だけになるので、文字数 = バイト数
  const bytes = new URL(bookmarklet.trim()).href.length;
  const size = `${bytes.toLocaleString("en-US")} バイト`;

  if (bytes > BOOKMARKLET_WARN_BYTES) {
    console.warn(
      `⚠️ ブックマークレットが長すぎるかも: ${size}` +
        `（目安 ${warnB} / 上限 ${maxB} バイト）`,
    );
  }
  if (bytes > BOOKMARKLET_MAX_BYTES) {
    throw new Error(
      `ブックマークレットが長すぎる: ${size}（上限 ${maxB} バイト）`,
    );
  } else {
    console.log(
      `✅ ブックマークレットの長さ: ${size}（目安 ${warnB} / 上限 ${maxB} バイト）`,
    );
  }
  return bytes;
}
