import { scoreRules } from "./rules.js";
import type { ElemContext, ScoreRule } from "./types.js";
import { getFrameWindow } from "./util.js";

const keyRules = scoreRules.filter((r) => r.isKeyRule);
const subRules = scoreRules.filter((r) => !r.isKeyRule);

/**
 * 要素に対してスコアリングを行う
 * @param elem 対象の要素
 * @param fixedCache isFixedの結果をキャッシュするためのWeakMap
 * @param scoreEverything デバッグ用。通常はfalseで、キールールが1つも当てはまらなければサブルールは無視してパフォーマンスを向上させる。trueにすると、キールールがなくてもサブルールを評価する
 * @returns スコアと理由の配列と、キールールが1つでも当てはまったかどうか
 */
export function getScoreAndReason(
  info: { elem: Element; rect: DOMRect; cs: CSSStyleDeclaration },
  fixedCache: WeakMap<Element, boolean>,
  scoreEverything = false,
): {
  score: number;
  reasons: string[];
  hasKeyRule: boolean;
} {
  const result = { score: 0, reasons: new Array<string>(), hasKeyRule: false };

  const ctx = buildContext(info.elem, info.cs, info.rect, fixedCache);

  const apply = (rule: ScoreRule) => {
    if (rule.condition(ctx)) {
      result.score += rule.score;
      result.reasons.push(`${rule.reason}(${rule.score})`);
      if (rule.isKeyRule) result.hasKeyRule = true;
    }
  };

  keyRules.forEach(apply);
  if (!result.hasKeyRule && !scoreEverything) return result; // キールールが1つも当てはまらなければ、サブルールは無視する
  subRules.forEach(apply);

  return result;
}

function buildContext(
  elem: Element,
  cs: CSSStyleDeclaration,
  rect: DOMRect,
  fixedCache: WeakMap<Element, boolean>,
): ElemContext {
  const win = getFrameWindow(elem) ?? window;
  // getComputedStyleもvw/vhなどがframe基準になることがあるので一応対策
  const beforeText = win
    .getComputedStyle(elem, "::before")
    .content.replace(/^["']|["']$/g, "");
  const afterText = win
    .getComputedStyle(elem, "::after")
    .content.replace(/^["']|["']$/g, "");
  return {
    win: win,
    elem,
    cs,
    rect,
    labels: ["aria-label", "title", "alt"]
      .map((a) => elem.getAttribute(a)?.trim())
      .filter((v): v is string => !!v),
    text: (elem.textContent || "").trim(),
    beforeText,
    afterText,
    clickable: isClickable(elem, cs),
    id: elem.id,
    classList: Array.from(elem.classList),
    fixedCache,
    dataAttributes: Array.from(elem.attributes)
      .map((a) => a.name)
      .filter((n) => n.startsWith("data-")),
  };
}

function isClickable(elem: Element, cs: CSSStyleDeclaration): boolean {
  if (cs.display === "none" || cs.visibility === "hidden") return false;
  if (cs.pointerEvents === "none") return false;

  return (
    !isDisabled(elem) &&
    (isNativeClickable(elem) ||
      hasTabIndex(elem) ||
      hasOnClick(elem) ||
      seemsClickable(elem, cs))
  );
}

function isDisabled(elem: Element): boolean {
  // <button disabled>の場合、getAttributeだとから文字になるから、hasAttributeね～
  return (
    elem.getAttribute("aria-disabled") === "true" ||
    elem.hasAttribute("disabled")
  );
}

function isNativeClickable(elem: Element): boolean {
  const clickableTags = [
    "A",
    "BUTTON",
    "INPUT",
    "SELECT",
    "TEXTAREA",
    "LABEL",
    "SUMMARY",
  ];
  return clickableTags.includes(elem.tagName);
}

function hasTabIndex(elem: Element): boolean {
  return elem.hasAttribute("tabindex");
}

function hasOnClick(elem: Element): boolean {
  // iframe内の要素は、トップのwindow.HTMLElementではなく、iframe内のwindow.HTMLElementなので、instanceofでは判定できない。そのためNode.ELEMENT_NODEで判定したうえで、onclickへはas HTMLElementでキャストしてからアクセスする。
  return (
    elem.nodeType === Node.ELEMENT_NODE &&
    typeof (elem as HTMLElement).onclick === "function"
  );
}

function seemsClickable(elem: Element, cs: CSSStyleDeclaration): boolean {
  return (
    elem.matches("a,button,[role=button],[onclick]") ||
    cs.cursor === "pointer" ||
    (elem.hasAttribute("tabindex") &&
      Number(elem.getAttribute("tabindex")) >= 0)
    //tabindexが負の値の場合は、押せないことを明示している可能性が高い(常識的な実装者なら、tabindex=-1の要素は押せないことを明示するために使うはず)
  );
}
