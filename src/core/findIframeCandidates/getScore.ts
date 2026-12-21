import { scoreRules } from "./rules.js";
import type { IframeContext } from "./types.js";

export function getScoreAndReason(
  iframe: HTMLIFrameElement,
  fixedCache: WeakMap<Element, boolean>,
): {
  score: number;
  reasons: string[];
  isFloating: boolean;
  hasKeyRule?: boolean;
  hasNGRule?: boolean;
} {
  const ctx = buildContext(iframe, fixedCache);
  const result = {
    score: 0,
    reasons: new Array<string>(),
    isFloating: ctx.isFloating,
    hasKeyRule: false,
    hasNGRule: false,
  };

  for (const rule of scoreRules) {
    if (rule.condition(ctx)) {
      result.score += rule.score;
      result.reasons.push(`${rule.reason}(${rule.score})`);
      if (rule.isKeyRule) result.hasKeyRule = true;
      if (rule.isNGRule) result.hasNGRule = true;
    }
  }
  return result;
}

function buildContext(
  iframe: HTMLIFrameElement,
  fixedCache: WeakMap<Element, boolean>,
): IframeContext {
  const crossOrigin = isCrossOriginUrl(iframe);
  const isFloatingBool = isFloating(iframe, fixedCache);
  return {
    frame: iframe,
    rect: iframe.getBoundingClientRect(),
    host: iframe.src ? new URL(iframe.src).host : "",
    crossOrigin: crossOrigin,
    labels: ["aria-label", "title", "alt"]
      .map((a) => iframe.getAttribute(a)?.trim())
      .filter((v): v is string => !!v),

    id: iframe.id,
    classList: [...iframe.classList],
    dataAttrNames: [...iframe.attributes]
      .filter((attr) => attr.name.startsWith("data-"))
      .map((attr) => attr.name),
    isFloating: isFloatingBool,
    ancestorIdClassList: getAncestorIdClassList(iframe),
    fixedCache,
  };
}

function isCrossOriginUrl(iframe: HTMLIFrameElement): boolean {
  // srcdoc属性がある場合や、srcが空/about:blankの場合は同一オリジン
  // srcdocは、HTMLの <iframe> 要素に外部ファイルではなくHTMLの文字列を直接埋め込んで表示するための属性
  if (
    iframe.hasAttribute("srcdoc") ||
    !iframe.src ||
    iframe.src === "about:blank"
  )
    return false;

  try {
    const url = new URL(iframe.src, location.href);
    // origin（プロトコル + ドメイン + ポート）
    return url.origin !== location.origin;
  } catch {
    // javascript: , data: などの特殊スキーム、または不正なURL
    return true;
  }
}

function isFloating(
  iframe: HTMLIFrameElement,
  fixedCache: WeakMap<Element, boolean>,
): boolean {
  const cs = getComputedStyle(iframe);
  if (cs.position === "fixed" || cs.position === "sticky") return true;

  // 親要素に fixed/sticky がある場合も浮いているとみなす
  return hasFixedAncestor(iframe, fixedCache);
}

function hasFixedAncestor(
  frame: HTMLIFrameElement,
  fixedCache: WeakMap<Element, boolean>,
): boolean {
  // ownerDocument.bodyは、その要素が属している最上位の要素ってことね。iframeの中にいる場合は、iframeのbodyになる
  const body = frame.ownerDocument.body;
  const visited: Element[] = [];
  let result = false;
  for (
    let currElem: Element | null = frame.parentElement; //自分は含まない
    currElem && currElem !== body;
    currElem = currElem.parentElement
  ) {
    const cached = fixedCache.get(currElem);
    if (cached !== undefined) {
      result = cached;
      break;
    }
    visited.push(currElem);
    const pos = getComputedStyle(currElem).position;
    if (pos === "fixed" || pos === "sticky") {
      result = true;
      break;
    }
  }
  visited.forEach((v) => fixedCache.set(v, result));
  return result;
}

function getAncestorIdClassList(frame: HTMLIFrameElement): string[] {
  let list: string[] = [];
  let currElem: Element | null = frame.parentElement;
  for (let i = 0; i < 4 && currElem; i++) {
    const idClass = [currElem.id, ...currElem.classList]
      .map((cls) => cls.split(/[-_]/))
      .flat();
    list = [...list, ...idClass.map((cls) => cls.toLowerCase())];
    currElem = currElem.parentElement;
  }
  return list;
}
