import type { ScoreRule } from "./types.js";

/*
- ^ $: (先頭と末尾のやつ)完全一致
- i: 大文字小文字を区別しない
- data-: 必ず先頭にdata-がつく
- ? : 直前の文字列が0回または1回繰り返される
- (?: ): キャプチャしないグループ化
- . : 任意の1文字
- * : 直前の文字を0回以上繰り返す
- .*: 任意の文字列（0文字以上）
- (?:.*-)? : 任意の文字列が0回または1回繰り返される（ハイフンを含む）
- (?:-.*)? : ハイフンと任意の文字列が0回または1回繰り返される
- (ad|advertisement|advertising|google-container-id): いずれかの単語にマッチ
*/
const AD_DATA_ATTRS_KEY =
  /^data-(?:.*-)?(ad|advertisement|advertising|google-container-id)(?:-.*)?$/i;
/*
- \b: 単語の境界（単語の前後に空白や句読点がある場合にマッチ）
- 3rd[- ]party: 3rd-party または 3rd party にマッチ
*/
const AD_LABEL_PARTIAL =
  /\b(ad|ads|advertisement|advertising)\b|3rd[- ]party|広告|スポンサー/i;
const AD_IDCLS =
  /^(ad|ads|adsbygoogle|advert|advertisement|sponsor|sponsored|aswift|pr)$/i;
const AD_SIZE_MODELS = [
  [300, 250],
  [320, 50],
  [320, 100],
  [728, 90],
  [160, 600],
  [300, 600],
  [336, 280],
] as const;
const AD_MIN_SIZE = 30; // 広告と判定する最小の幅または高さ(px)
const AD_SIZE_TOLERANCE = 2; // ±2pxの誤差を許容する

/*
- (?:^|\.): サブドメインまたは先頭一致
*/
const AD_DOMAINS =
  /(?:^|\.)(?:doubleclick\.net|googlesyndication\.com|amazon-adsystem\.com|adnxs\.com|criteo\.(?:com|net)|taboola\.com|outbrain\.com)$/i;

const VIDEO_MAP_SNS_DOMAINS =
  /(?:^|\.)(?:youtube\.com|youtu\.be|nicovideo\.jp|twitter\.com|tiktok\.com|x\.com|bsky\.app)$/i;
const CERTIFICATION_DOMAINS =
  /(?:^|\.)(?:accounts\.google\.com|recaptcha\.google\.com)$/i;
const PAYMENT_DOMAINS =
  /(?:^|\.)(?:paypal\.com|stripe\.com|squareup\.com|apple\.com|google\.com)$/i;

export const scoreRules: ScoreRule[] = [
  {
    score: 50,
    reason: "srcが既知の広告ドメイン",
    isKeyRule: true,
    condition: (ctx) => AD_DOMAINS.test(ctx.host),
  },
  {
    // googleの広告タグは、srcなしのiframeで、内部に広告ドメインのiframeを持つことがある
    score: 45,
    reason: "中に広告ドメインのiframeがある",
    isKeyRule: true,
    condition: (ctx) => {
      const doc = ctx.frame.contentDocument;
      if (!doc) return false;
      return [...doc.querySelectorAll("iframe")].some((f) => {
        try {
          return AD_DOMAINS.test(new URL(f.src).host);
        } catch {
          return false;
        }
      });
    },
  },
  {
    score: 35,
    reason: "広告系のdata-*属性名を持っている",
    isKeyRule: true,
    condition: (ctx) =>
      ctx.dataAttrNames.some((attr) => AD_DATA_ATTRS_KEY.test(attr)),
  },
  {
    score: 35,
    reason: "広告系のラベルを持っている",
    isKeyRule: true,
    condition: (ctx) => ctx.labels.some((l) => AD_LABEL_PARTIAL.test(l)),
  },
  {
    score: 35,
    reason: "広告系のIDやクラス名を持っている",
    isKeyRule: true,
    condition: (ctx) =>
      [ctx.id, ...ctx.classList]
        .map((idcl) => idcl.split(/[\s\-_]+/))
        .flat()
        .some((idcl) => AD_IDCLS.test(idcl)),
  },
  {
    score: 30,
    reason: "先祖のclass/idに広告系の文字列を持っている",
    isKeyRule: true,
    condition: (ctx) =>
      ctx.ancestorIdClassList.some((token) => AD_IDCLS.test(token)),
  },
  {
    score: 30,
    reason: "画面の50%以上を覆っている",
    condition: (ctx) => {
      const { width, height } = ctx.rect;
      return width * height > 0.5 * window.innerWidth * window.innerHeight;
    },
  },
  {
    score: 20,
    reason: "広告っぽいサイズ",
    condition: (ctx) => {
      const { width, height } = ctx.rect;
      return AD_SIZE_MODELS.some(
        ([w, h]) =>
          Math.abs(width - w) <= AD_SIZE_TOLERANCE &&
          Math.abs(height - h) <= AD_SIZE_TOLERANCE,
      );
    },
  },
  {
    score: 20,
    reason: "iframeが浮いている",

    condition: (ctx) => ctx.isFloating,
  },
  {
    score: 20,
    reason: "iframeがクロスオリジン",
    condition: (ctx) => ctx.crossOrigin,
  },
  {
    score: 5,
    reason: "sandbox属性がある",
    condition: (ctx) => ctx.frame.hasAttribute("sandbox"),
  },
  {
    score: -50,
    reason: "iframeが小さすぎる(トラッキング用のiframeなど)",
    isNGRule: true,
    condition: (ctx) =>
      ctx.rect.width < AD_MIN_SIZE || ctx.rect.height < AD_MIN_SIZE,
  },

  {
    score: -50,
    reason: "SNS系の動画埋め込み",
    isNGRule: true,
    condition: (ctx) => VIDEO_MAP_SNS_DOMAINS.test(ctx.host),
  },
  {
    score: -50,
    reason: "認証系のiframe",
    isNGRule: true,
    condition: (ctx) => CERTIFICATION_DOMAINS.test(ctx.host),
  },
  {
    score: -50,
    reason: "決済系のiframe",
    isNGRule: true,
    condition: (ctx) => PAYMENT_DOMAINS.test(ctx.host),
  },
];
