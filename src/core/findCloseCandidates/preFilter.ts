import type { WindowFrame } from "./types.js";
import { getFrameWindow } from "./util.js";

const MAX_HEIGHT = 200;
// const MAX_WIDTH = 200;
const MIN_SIZE = 0;

export function preFilter(
  elem: Element,
): { rect: DOMRect; cs: CSSStyleDeclaration } | null {
  const win = getFrameWindow(elem);
  if (!win) return null;
  const rect = elem.getBoundingClientRect();
  if (!isProperSize(rect) || !isOnScreen(rect, win)) return null; // 安いチェックを先に
  if (isSVGComponent(elem, win)) return null;
  const cs = win.getComputedStyle(elem);
  if (isHidden(cs)) return null;
  return { rect, cs };
}

/**
 * 要素が画面内にあるかどうかを判定する
 * @param rect 判定対象の要素の矩形情報
 * @param win 要素が属するウィンドウ
 * @returns 画面内にある場合はtrue、画面外にある場合はfalse
 */
function isOnScreen(rect: DOMRect, win: WindowFrame): boolean {
  if (rect.bottom < 0 || rect.top > win.innerHeight) return false;
  if (rect.right < 0 || rect.left > win.innerWidth) return false;

  return true;
}

function isProperSize(rect: DOMRect): boolean {
  // todo: 横長の閉じるボタンが存在するので臨時削除 対応は後で考える
  if (/*rect.width >= MAX_WIDTH ||*/ rect.height >= MAX_HEIGHT) return false;
  // 親がhiddenなどの場合もこれで弾くことになるので割と重要↓
  if (rect.width <= MIN_SIZE || rect.height <= MIN_SIZE) return false;

  return true;
}

function isHidden(cs: CSSStyleDeclaration): boolean {
  return (
    cs.display === "none" || cs.visibility === "hidden" || +cs.opacity === 0
  );
}

/**
 * SVGの中のパーツを除外
 * 本体(SVGSVGElement)は残す
 */
function isSVGComponent(elem: Element, win: WindowFrame): boolean {
  // iframet対策
  return elem instanceof win.SVGElement && !(elem instanceof win.SVGSVGElement);
}
