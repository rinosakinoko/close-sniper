const MAX_HEIGHT = 200;
const MAX_WIDTH = 200;
const MIN_SIZE = 0;

export function preFilter(elem: Element): boolean {
  const rect = elem.getBoundingClientRect();
  return (
    isProperSize(rect) &&
    isOnScreen(rect) &&
    !isSVGComponent(elem) &&
    !isHidden(elem)
  );
}

function isOnScreen(rect: DOMRect): boolean {
  if (rect.bottom < 0 || rect.top > window.innerHeight) return false;
  if (rect.right < 0 || rect.left > window.innerWidth) return false;

  return true;
}

function isProperSize(rect: DOMRect): boolean {
  // todo: 横長の閉じるボタンが存在するので臨時削除 対応は後で考える
  if (/*rect.width >= MAX_WIDTH ||*/ rect.height >= MAX_HEIGHT) return false;
  // 親がhiddenなどの場合もこれで弾くことになるので割と重要↓
  if (rect.width <= MIN_SIZE || rect.height <= MIN_SIZE) return false;

  return true;
}

function isHidden(elem: Element): boolean {
  const cs = getComputedStyle(elem);
  return (
    cs.display === "none" || cs.visibility === "hidden" || +cs.opacity === 0
  );
}

/**
 * SVGの中のパーツを除外
 * 本体(SVGSVGElement)は残す
 */
function isSVGComponent(elem: Element): boolean {
  return elem instanceof SVGElement && !(elem instanceof SVGSVGElement);
}
