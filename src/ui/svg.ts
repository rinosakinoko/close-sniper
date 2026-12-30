const SVG_NS = "http://www.w3.org/2000/svg";

export type Shape = {
  tag: "circle" | "line" | "path";
  attrs: Record<string, string>;
};

/***
 *SVGのDOM要素を生成する。
 * @param shapes - SVGの形状の配列
 * @returns SVG要素
 *
 * これにより、innnerHTMLではなくappendで安全にSVGを生成できる。セキュリティ厳しいサイトでも安心して使える。
 *
 * ```ts
 * /// 例: 照準のSVGを生成して、elementに追加する
 *  element.append(createSvgIcon(RETICLE));
 * ```
 */
export function createSvgIcon(shapes: readonly Shape[]): SVGSVGElement {
  const svg = document.createElementNS(SVG_NS, "svg");
  svg.setAttribute("viewBox", "0 0 32 32");
  svg.setAttribute("aria-hidden", "true");
  for (const { tag, attrs } of shapes) {
    const el = document.createElementNS(SVG_NS, tag);
    for (const [name, value] of Object.entries(attrs)) {
      el.setAttribute(name, value);
    }
    svg.appendChild(el);
  }
  return svg;
}

const line = (
  start: { x: string; y: string },
  end: { x: string; y: string },
  strokeLinecap: "round" | "butt" | "square" = "round",
  className: string,
): Shape => ({
  tag: "line",
  // 外側の端から中心(16,16)へ引く。向きが大事
  attrs: {
    class: className,
    x1: start.x,
    y1: start.y,
    x2: end.x,
    y2: end.y,
    "stroke-linecap": strokeLinecap,
  },
});

/**
 * 照準のSVG
 * 縁の部分はclaas="ring"、腕の部分はclass="arm"が付与される。
 * 参考程度にこれが元のSVG↓
 * ```svg
 * <svg viewBox="0 0 32 32" aria-hidden="true">
 *  <circle cx="16" cy="16" r="9" />
 *  <circle cx="16" cy="16" r="4" />
 *  <line x1="16" y1="2" x2="16" y2="12" stroke-linecap="round"/>
 *  <line x1="16" y1="20" x2="16" y2="30" stroke-linecap="round"/>
 *  <line x1="2" y1="16" x2="12" y2="16" stroke-linecap="round"/>
 *  <line x1="20" y1="16" x2="30" y2="16" stroke-linecap="round"/>
 * </svg>
 * ```
 */
export const RETICLE: readonly Shape[] = [
  { tag: "circle", attrs: { class: "ring", cx: "16", cy: "16", r: "9" } },
  { tag: "circle", attrs: { class: "ring", cx: "16", cy: "16", r: "4" } },
  line({ x: "16", y: "2" }, { x: "16", y: "12" }, "round", "arm arm-top"),
  line({ x: "16", y: "20" }, { x: "16", y: "30" }, "round", "arm arm-bottom"),
  line({ x: "2", y: "16" }, { x: "12", y: "16" }, "round", "arm arm-left"),
  line({ x: "20", y: "16" }, { x: "30", y: "16" }, "round", "arm arm-right"),
];
// top,leftとかのclass名はicon.cssで×ボタンに変形させるために用いる

export const CHEVRON_UP: readonly Shape[] = [
  {
    tag: "path",
    attrs: {
      d: "M16 9L24 21H8Z",
      fill: "currentColor",
      "stroke-linejoin": "round",
    },
  },
];
export const CHEVRON_DOWN: readonly Shape[] = [
  {
    tag: "path",
    attrs: {
      d: "M16 23L24 11H8Z",
      fill: "currentColor",
      "stroke-linejoin": "round",
    },
  },
];

export const EXPLOSION: readonly Shape[] = [
  {
    tag: "path",
    attrs: {
      d: "M13.5 1.7Q16.5 12 19.9 7.3Q19 12 26.7 7Q19.8 14.7 28 16.4Q21.3 17.4 28.8 22.8Q19.3 19 21.4 24.4Q17.8 20.7 17.9 29.4Q15.2 19.4 9.6 25.5Q12.3 19.4 3.4 23.3Q12.5 16.6 3.7 13.6Q12 14 5.6 6.6Q14.1 12.5 13.5 1.7Z",
      fill: "var(--cs-accent)",
      stroke: "none",
    },
  },
];
