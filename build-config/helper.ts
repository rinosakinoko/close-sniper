import fs from "node:fs";

/** 全部をエンコードすると文字数がだいぶ長くなるので、最小限エンコードしないとぶっ壊れる文字だけエンコードする*/
export const encodeBookmarklet = (code: string) =>
  "javascript:" + code.replace(/[%\n#"]/g, (c) => encodeURIComponent(c));

export const generateLicenseHeader = () => {
  const year = new Date().getFullYear();
  const pkg = JSON.parse(fs.readFileSync("./package.json", "utf-8"));
  return `/*! ${pkg.name} v${pkg.version} | MIT License | (c) ${year} rinosakinoko | ${pkg.repository.url.replace("git+", "").replace(/\.git$/, "")} */`;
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
        run_at: "document_idle",
      },
    ],
  });
};
