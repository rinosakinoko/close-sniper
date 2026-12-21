/** 全部をエンコードすると文字数がだいぶ長くなるので、最小限エンコードしないとぶっ壊れる文字だけエンコードする*/
export const encodeBookmarklet = (code) =>
  "javascript:" + code.replace(/[%\n#"]/g, (c) => encodeURIComponent(c));
