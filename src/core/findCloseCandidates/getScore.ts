import { scoreRules } from "./rules.js";
import type { ElemContext } from "./types.js";

export function getScoreAndReason(
  elem: Element,
  fixedCache: WeakMap<Element, boolean>,
): {
  score: number;
  reasons: string[];
  hasKeyRule: boolean;
} {
  const result = { score: 0, reasons: new Array<string>(), hasKeyRule: false };

  const ctx = buildContext(elem, fixedCache);

  for (const rule of scoreRules) {
    if (rule.condition(ctx)) {
      result.score += rule.score;
      result.reasons.push(`${rule.reason}(${rule.score})`);
      if (rule.isKeyRule) result.hasKeyRule = true;
    }
  }

  return result;
}

function buildContext(
  elem: Element,
  fixedCache: WeakMap<Element, boolean>,
): ElemContext {
  const cs = getComputedStyle(elem);
  const beforeText = getComputedStyle(elem, "::before").content.replace(
    /^["']|["']$/g,
    "",
  );
  const afterText = getComputedStyle(elem, "::after").content.replace(
    /^["']|["']$/g,
    "",
  );
  return {
    elem,
    cs,
    rect: elem.getBoundingClientRect(),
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
  return elem instanceof HTMLElement && typeof elem.onclick === "function";
}

function seemsClickable(elem: Element, cs: CSSStyleDeclaration): boolean {
  return (
    elem.matches("a,button,[role=button],[onclick]") || cs.cursor === "pointer"
  );
}
