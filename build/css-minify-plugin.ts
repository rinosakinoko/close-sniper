import { transform as esTransform, type Plugin } from "esbuild";
import fs from "node:fs/promises";

export const inlineMinifyCssPlugin: Plugin = {
  name: "inline-minify-css",
  setup(build) {
    build.onLoad({ filter: /\.css$/ }, async (args) => {
      // 1. CSSファイルを読み込む
      const rawCss = await fs.readFile(args.path, "utf8");

      // 2. esbuild自身のtransform機能でCSSをminifyする
      const { code } = await esTransform(rawCss, {
        loader: "css",
        minify: true,
      });

      // 3. minify済みの文字列をJSにテキストとして渡す
      return {
        contents: code,
        loader: "text",
      };
    });
  },
};
