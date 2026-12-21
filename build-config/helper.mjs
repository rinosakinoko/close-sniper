import fs from "node:fs";

/** 全部をエンコードすると文字数がだいぶ長くなるので、最小限エンコードしないとぶっ壊れる文字だけエンコードする*/
export const encodeBookmarklet = (code) =>
  "javascript:" + code.replace(/[%\n#"]/g, (c) => encodeURIComponent(c));

export const generateLicenseHeader = () => {
  const year = new Date().getFullYear();
  const pkg = JSON.parse(fs.readFileSync("./package.json", "utf-8"));
  return `/*! ${pkg.name} v${pkg.version} | MIT License | (c) ${year} rinosakinoko | ${pkg.repository.url.replace("git+", "").replace(/\.git$/, "")} */`;
};
