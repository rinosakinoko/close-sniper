/*
i: 大文字小文字を区別しない
^ $: 完全一致
*/

import { dataSvgLooksLikeX, looksLikeX } from "./rule.svg.js";
import type { ElemContext, ScoreRule } from "./types.js";

const CLOSE_LABEL_EXACT = /^(close|dismiss|閉じる|とじる|消す|skip|スキップ)$/i;

const CLOSE_TEXT =
  /^(×|✕|✖|╳|x|⊗|close|☒|閉じる|とじる|skip|スキップ|消す|非表示)$/i;

// 英単語は、単語として区切れているときだけ一致させる
// 前後が英数字・_・- なら、別の単語の一部とみなす
const CLOSE_LABEL_PARTIAL =
  /(^|[^\w-])(close|dismiss|skip)(?![\w-])|閉じる|とじる|消す|スキップ/i;
const CLOSE_TEXT_PARTIAL =
  /(^|[^\w-])(close|skip)(?![\w-])|閉じる|とじる|スキップ|消す|非表示/i;

/** これより長い文章は、ボタンの文字ではなく説明文とみなす */
const MAX_PARTIAL_LENGTH = 30;

// btn-xs 「小」や btn-xl「大」などを避けるために、xの前後に[a-z]がある場合は除外する
const CLOSE_IDCLS =
  /(close|dismiss|btn-x(?![a-z])|icon-x(?![a-z])|btn-close|icon-close)/i;
// snsはx.com対策で。
const CLOSE_IDCLS_NG = /[Dd]isclos|[Ee]nclos|[Cc]losets?(?![a-z])/g;

const CORNER_THRESHOLD = 20; // 隅とみなす距離の閾値（ピクセル）
const FRAME_AREA_RATIO = 4; // 面積が自分の4倍以上の要素を「枠」とみなす
const CLOSE_IMG_NAME = /(close|batsu|x[_-]?(btn|button|icon)|[/_-]x[_.-])/i;

export const scoreRules: ScoreRule[] = [
  {
    score: 50,
    reason: "CLOSE_LABEL完全一致",
    isKeyRule: true,
    condition: (ctx) => ctx.labels.some((l) => CLOSE_LABEL_EXACT.test(l)),
  },
  {
    score: 40,
    reason: "CLOSE_LABEL部分一致",
    isKeyRule: true,
    condition: (ctx) =>
      ctx.labels.some(
        (l) => !CLOSE_LABEL_EXACT.test(l) && CLOSE_LABEL_PARTIAL.test(l),
      ),
  },
  {
    score: 45,
    reason: "CLOSE_TEXT完全一致",
    isKeyRule: true,
    condition: (ctx) => CLOSE_TEXT.test(ctx.text),
  },
  {
    score: 45,
    reason: "CLOSE_BEFORE_TEXT完全一致",
    isKeyRule: true,
    condition: (ctx) => CLOSE_TEXT.test(ctx.beforeText),
  },
  {
    score: 45,
    reason: "CLOSE_AFTER_TEXT完全一致",
    isKeyRule: true,
    condition: (ctx) => CLOSE_TEXT.test(ctx.afterText),
  },
  {
    score: 40,
    reason: "CLOSE_TEXT部分一致",
    isKeyRule: true,
    condition: (ctx) =>
      ctx.text.length <= MAX_PARTIAL_LENGTH &&
      !CLOSE_TEXT.test(ctx.text) &&
      CLOSE_TEXT_PARTIAL.test(ctx.text),
  },
  {
    score: 40,
    reason: "CLOSE_BEFORE_TEXT部分一致",
    isKeyRule: true,
    condition: (ctx) =>
      ctx.beforeText.length <= MAX_PARTIAL_LENGTH &&
      !CLOSE_TEXT.test(ctx.beforeText) &&
      CLOSE_TEXT_PARTIAL.test(ctx.beforeText),
  },
  {
    score: 40,
    reason: "CLOSE_AFTER_TEXT部分一致",
    isKeyRule: true,
    condition: (ctx) =>
      ctx.afterText.length <= MAX_PARTIAL_LENGTH &&
      !CLOSE_TEXT.test(ctx.afterText) &&
      CLOSE_TEXT_PARTIAL.test(ctx.afterText),
  },
  {
    score: 45,
    reason: "CLOSE_IDCLS完全一致または部分一致",
    isKeyRule: true,
    condition: (ctx) =>
      ctx.classList.some((cls) => hasCloseWord(cls)) || hasCloseWord(ctx.id),
  },
  {
    score: 40,
    reason: "data-*属性にclose系",
    isKeyRule: true,
    condition: (ctx) => {
      for (const attr of ctx.dataAttributes) {
        if (CLOSE_IDCLS.test(ctx.elem.getAttribute(attr) || "")) return true;
      }
      return false;
    },
  },
  {
    score: 40,
    reason: "data属性名がclose系",
    isKeyRule: true,
    condition: (ctx) =>
      ctx.dataAttributes.some((attr) => CLOSE_IDCLS.test(attr)),
  },
  {
    score: 40,
    reason: "背景画像URLからして画像名がcloseっぽい",
    isKeyRule: true,
    condition: isBgImgUrlButtonish,
  },
  {
    score: 40,
    reason: "before/after擬似要素で × の形をしている",
    isKeyRule: true,
    condition: hasBeforeAfterCssX,
  },
  {
    score: 40,
    reason: "SVGが×の形",
    isKeyRule: true,
    condition: (ctx) =>
      ctx.elem instanceof ctx.win.SVGSVGElement &&
      ctx.rect.width <= 60 &&
      looksLikeX(ctx.elem),
  },
  {
    score: 40,
    reason: "背景・画像のSVGが×の形",
    isKeyRule: true,
    condition: (ctx) => {
      if (ctx.rect.width > 60) return false;
      const images = [
        ctx.cs.backgroundImage,
        ctx.win.getComputedStyle(ctx.elem, "::before").backgroundImage,
        ctx.win.getComputedStyle(ctx.elem, "::after").backgroundImage,
      ];
      if (ctx.elem instanceof ctx.win.HTMLImageElement) {
        images.push(ctx.elem.src);
      }
      return images.some(dataSvgLooksLikeX);
    },
  },
  {
    score: 35,
    reason: "近い祖先のclassがclose系",
    isKeyRule: true,
    condition: (ctx) => {
      let p = ctx.elem.parentElement;
      // 3階層までさかのぼって、class/idにclose系があればtrue
      for (let i = 0; i < 3 && p; i++, p = p.parentElement) {
        // svgの場合、classNameはオブジェクトなので、getAttributeで取得する
        if (
          CLOSE_IDCLS.test(p.getAttribute("class") || "") ||
          CLOSE_IDCLS.test(p.id)
        )
          return true;
      }
      return false;
    },
  },
  {
    score: 30,
    reason: "祖先にposition:fixed/sticky",
    condition: hasFixedAncestor,
  },
  {
    score: 20,
    reason: "クリック可能な要素",
    condition: (ctx) => ctx.clickable,
  },
  {
    score: 15,
    reason: "枠の隅に配置されている",
    condition: (c) => {
      // 先祖がなければ、画面全体を枠とみなす
      const frame =
        findFrame(c.elem, c.rect) ??
        new DOMRect(0, 0, c.win.innerWidth, c.win.innerHeight);
      const t = CORNER_THRESHOLD;
      const nearLeft = c.rect.left - frame.left <= t;
      const nearRight = frame.right - c.rect.right <= t;
      const nearTop = c.rect.top - frame.top <= t;
      const nearBottom = frame.bottom - c.rect.bottom <= t;
      return (nearLeft || nearRight) && (nearTop || nearBottom);
    },
  },

  {
    score: -1000,
    reason: "リンクの中にある",
    condition: isInLinkAnchor,
  },
  {
    score: -20,
    reason:
      'CLOSE_TEXT に一致するが、近くに <input type="search"> やフォームがある',
    condition: (ctx) => {
      if (!CLOSE_TEXT.test(ctx.text)) return false;

      // elem.closest()は親方向にさかのぼって一番近くにあった要素を返す
      const searchInput = ctx.elem
        .closest("form")
        ?.querySelector('input[type="search"]');
      return !!searchInput;
    },
  },
  {
    score: -60,
    reason: "広告の中身（画像・動画・iframe）を含んでいる",
    condition: (ctx) =>
      [
        ...ctx.elem.querySelectorAll("img, video, iframe, canvas, picture"),
      ].some((m) => {
        const r = m.getBoundingClientRect();
        return r.width > 40 || r.height > 40; // ×アイコンくらいの小さい画像は除く
      }),
  },
  {
    score: -100,
    reason: "SNS関連のclass/id （主にx.comへのリンク対策）",
    condition: (ctx) => {
      const xLikeIdCls = /(sns|social|share)/i;
      return (
        ctx.classList.some((cls) => xLikeIdCls.test(cls)) ||
        xLikeIdCls.test(ctx.id)
      );
    },
  },
];

function hasFixedAncestor(ctx: ElemContext): boolean {
  const { elem, fixedCache } = ctx;
  // elem.ownerDocument.bodyは、その要素が属している最上位の要素ってことね。iframeの中にいる場合は、iframeのbodyになる
  const body = elem.ownerDocument.body;
  const visited: Element[] = [];
  let result = false;
  for (
    let p: Element | null = elem.parentElement;
    p && p !== body;
    p = p.parentElement
  ) {
    const cached = fixedCache.get(p);
    if (cached !== undefined) {
      result = cached;
      break;
    }
    visited.push(p);
    const pos = ctx.win.getComputedStyle(p).position;
    if (pos === "fixed" || pos === "sticky") {
      result = true;
      break;
    }
  }
  visited.forEach((v) => fixedCache.set(v, result));
  return result;
}

/**
 * 自分より十分大きい最初の先祖要素を探す
 *
 */
function findFrame(elem: Element, rect: DOMRect): DOMRect | null {
  const area = rect.width * rect.height;
  for (
    let p = elem.parentElement;
    p && p !== elem.ownerDocument.body;
    p = p.parentElement
  ) {
    const r = p.getBoundingClientRect();
    if (r.width * r.height >= area * FRAME_AREA_RATIO) return r;
  }
  return null;
}

/** 最低限典型的なやつはすくえると思う */
function hasBeforeAfterCssX(ctx: ElemContext): boolean {
  const angles = ["::before", "::after"].map((p) => {
    // ↓ ブラウザ内部では、transform:rotateの角度は matrix(a, b, c, d, e, f) の形で返ってくるので、atan2で角度に変換する
    const t = ctx.win.getComputedStyle(ctx.elem, p).transform; // "matrix(a, b, c, d, e, f)"
    const m = t.match(/matrix\(([^,]+),\s*([^,]+)/);

    // ラジアンをdegに変換
    return m ? Math.round((Math.atan2(+m[2]!, +m[1]!) * 180) / Math.PI) : null;
  });
  // 片方が +45°、もう片方が -45°（または 135°）なら × の形
  return angles.includes(45) && (angles.includes(-45) || angles.includes(135));
}

function isBgImgUrlButtonish(ctx: ElemContext): boolean {
  const bg = ctx.cs.backgroundImage; // 'url("https://…/close_btn.png")'
  return CLOSE_IMG_NAME.test(bg);
}

function isInLinkAnchor(ctx: ElemContext): boolean {
  const a = ctx.elem.closest("a[href]");
  if (!a) return false;
  const href = a.getAttribute("href")?.trim();

  if (!href) return false;
  // 閉じるボタンでよく使う#、#!、#closeだけを見逃す
  // それ以外はページ内リンクでも除外する
  if (/^#(!|close)?$/i.test(href)) return false;
  if (href.startsWith("javascript:")) return false;

  return true;
}

/**
 * NGワードは検査から外す
 */
function hasCloseWord(value: string): boolean {
  return CLOSE_IDCLS.test(value.replace(CLOSE_IDCLS_NG, ""));
}
