/**
 * adoptedStyleSheetsを使ってCSSを適用するユーティリティ関数
 * adoptedStyleSheetsは、JSで作ったスタイルシートをDocumentやShadowRootに直接適用するAPIだにょ
 * @param root CSSをぶち込むルート
 * @param css 適用するCSS文字列
 * @returns 解除用の関数
 */
export function addStyles(root: Document | ShadowRoot, css: string) {
  const doc = root instanceof ShadowRoot ? root.ownerDocument : root;

  // そのdocumentのwindowを使う！
  const win = doc.defaultView;
  if (!win) return () => {};

  const sheet = new win.CSSStyleSheet();
  sheet.replaceSync(css);

  //既存のシートを残したまま追加
  root.adoptedStyleSheets = [...root.adoptedStyleSheets, sheet];

  return () => {
    // この関数でぶちこんだやつだけ引っこ抜く
    root.adoptedStyleSheets = root.adoptedStyleSheets.filter(
      (s) => s !== sheet,
    );
  };
}
