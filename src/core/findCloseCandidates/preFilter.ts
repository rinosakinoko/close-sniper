import type { WindowFrame } from "./types.js";
import { getFrameWindow } from "./util.js";

const MAX_HEIGHT = 200;
// const MAX_WIDTH = 200;
const MIN_SIZE = 0;

export function preFilter(
  elem: Element,
): { rect: DOMRect; cs: CSSStyleDeclaration } | null {
  // 安いチェックから先に行うこと～
  const win = getFrameWindow(elem);
  if (!win) return null;
  if (isMathTag(elem)) return null;
  const rect = elem.getBoundingClientRect();
  if (!isProperSize(rect) || !isOnScreen(rect, win)) return null;
  if (isSVGComponent(elem, win)) return null;
  const cs = win.getComputedStyle(elem);
  if (!isVisible(elem, cs)) return null;
  return { rect, cs };
}

/** 数式。閉じカッコの "close" や変数の x を×と間違えるので除外する
 * 広告の×ボタンの中に数式が含まれることは考えにくい。あったら爆笑
 */
function isMathTag(elem: Element): boolean {
  const MATH_SELECTOR = "mjx-container, .MathJax, .katex, math";
  // closestは自分自身も含めて検索するので、elemがMathJaxの中のmjx-containerだった場合もtrueになる
  return !!elem.closest(MATH_SELECTOR);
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

function isVisible(elem: Element, cs: CSSStyleDeclaration): boolean {
  // 親要素まあで遡って判定できる
  // 古いブラウザにはないので、あれば使う
  if (typeof elem.checkVisibility === "function") {
    return elem.checkVisibility({
      opacityProperty: true,
      visibilityProperty: true,
      contentVisibilityAuto: true,
    });
  }
  return (
    cs.display !== "none" &&
    cs.visibility !== "hidden" &&
    Number(cs.opacity) !== 0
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
