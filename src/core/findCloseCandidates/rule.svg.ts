/**
 * SVGが「×の形」をしているかを調べる。
 *
 * 考え方:
 *   1. SVGの線の上に等間隔で点を取る
 *   2. その点が、外枠の2本の対角線の上に並んでいれば×とみなす
 *
 * pathの文字列は読み解かないので、線で描いた×も、輪郭を塗った×も同じ方法で判定できる。
 *
 * 見つけられないもの:
 *   - 丸と×が1本のpathになっているアイコン
 *   - rect 2本で描いた×
 *   - close.png のような外部画像(中身を読めない)
 */

type Point = { x: number; y: number };

const SVG_NS = "http://www.w3.org/2000/svg";

/** 1つの図形から取る点の数(両端を含むので、実際は +1 個) */
const SAMPLES = 40;

/** 図形がこれより多いSVGは、複雑な絵やロゴとみなして調べない */
const MAX_SHAPES = 6;

/** 埋め込みSVGがこれより長いときは、×のような単純な絵ではないとみなす */
const MAX_DATA_SVG_LENGTH = 5000;

// ---------------------------------------------------------------------------
// 入口は2つ。ページ上の<svg>用と、URLに埋め込まれたSVG用
// ---------------------------------------------------------------------------

/** ページ上の <svg> 要素が×の形か */
export function looksLikeX(svg: SVGSVGElement): boolean {
  // circle や rect は見ない。「丸の中に×」の丸を無視するため
  const shapes = svg.querySelectorAll<SVGGeometryElement>(
    "path, line, polyline, polygon",
  );
  if (shapes.length === 0 || shapes.length > MAX_SHAPES) return false;

  const points: Point[] = [];
  for (const shape of shapes) {
    // アイコンの土台によくある、透明な四角は無視する
    const { fill, stroke } = getComputedStyle(shape);
    if (fill === "none" && stroke === "none") continue;

    // rotate などの transform を反映した位置に直すための行列
    const matrix = shape.getCTM();
    if (!matrix) continue;

    for (const point of samplePoints(shape)) {
      const { x, y } = point.matrixTransform(matrix);
      points.push({ x, y });
    }
  }
  return pointsLookLikeX(points);
}

/**
 * background-image や img の src に埋め込まれた data:image/svg+xml が×の形か。
 * 埋め込みSVGでない値("none" や https://... など)を渡すと false を返す
 */
export function dataSvgLooksLikeX(value: string): boolean {
  const source = decodeDataSvg(value);
  if (!source) return false;

  // [全体, タグ名, 属性の文字列] の一覧
  const tags = [...source.matchAll(/<(path|line|polyline|polygon)\b([^>]*)>/g)];
  if (tags.length > MAX_SHAPES) return false;

  const points: Point[] = [];
  for (const [, tag = "", attrText = ""] of tags) {
    // 透明な四角を無視する。strokeがどこかにあれば線で描いた絵なので残す
    if (/fill\s*=\s*["']none/.test(attrText) && !source.includes("stroke")) {
      continue;
    }

    // 文字列をinnerHTMLなどで読み込まず、図形を自分で作り直す。
    // 危ないコードが混ざらず、Trusted Typesを強制するサイトでも動く
    const shape = document.createElementNS(SVG_NS, tag);
    if (!(shape instanceof SVGGeometryElement)) continue;
    copyShapeAttributes(attrText, shape);

    points.push(...samplePoints(shape));
  }
  return pointsLookLikeX(points);
}

// ---------------------------------------------------------------------------
// ここから下は内部で使う部品
// ---------------------------------------------------------------------------

/** 図形の線をたどり、等間隔に点を取る */
function samplePoints(shape: SVGGeometryElement): DOMPoint[] {
  const length = shape.getTotalLength();
  if (length === 0) return [];
  return Array.from({ length: SAMPLES + 1 }, (_, i) =>
    shape.getPointAtLength((length * i) / SAMPLES),
  );
}

/** 点の集まりが×の形に並んでいるか */
function pointsLookLikeX(points: readonly Point[]): boolean {
  if (points.length === 0) return false;

  // 点全体を囲む外枠を求める
  const xs = points.map((p) => p.x);
  const ys = points.map((p) => p.y);
  const left = Math.min(...xs);
  const top = Math.min(...ys);
  const width = Math.max(...xs) - left;
  const height = Math.max(...ys) - top;
  if (width === 0 || height === 0) return false;

  // ×はほぼ正方形。細長い「>」や「✓」などをここで外す
  const ratio = width / height;
  if (ratio < 0.75 || ratio > 1.33) return false;

  let nearDiagonal = 0;
  let passesCenter = false;
  const corners = new Set<string>();

  for (const p of points) {
    // 大きさに左右されないよう、外枠を 0〜1 の正方形にそろえる
    const u = (p.x - left) / width;
    const v = (p.y - top) / height;

    // ＼ は u = v、／ は u + v = 1。どちらかに近ければ対角線の上とみなす。
    // 0.22 は、太い×の輪郭も入るようにするための余裕
    if (Math.min(Math.abs(u - v), Math.abs(u + v - 1)) < 0.22) nearDiagonal++;

    // 真ん中の近くを通るか
    if (Math.abs(u - 0.5) < 0.15 && Math.abs(v - 0.5) < 0.15) {
      passesCenter = true;
    }

    // どの隅に届いているか。Setなので同じ隅は1回だけ数える
    if ((u < 0.25 || u > 0.75) && (v < 0.25 || v > 0.75)) {
      corners.add(`${u > 0.5 ? "右" : "左"}${v > 0.5 ? "下" : "上"}`);
    }
  }

  // ほぼ全部の点が対角線の上にあり、中心を通り、四隅すべてに届いていれば×
  return (
    nearDiagonal / points.length > 0.95 && passesCenter && corners.size === 4
  );
}

/** 属性の文字列から、形に関わるものだけを図形に写す */
function copyShapeAttributes(attrText: string, shape: SVGElement): void {
  // 名前="値" と 名前='値' の両方に対応。\2 は「始まりと同じ引用符」の意味
  const attributes = attrText.matchAll(
    /\b(d|points|x1|y1|x2|y2)\s*=\s*(["'])(.*?)\2/gs,
  );
  for (const [, name = "", , text = ""] of attributes) {
    shape.setAttribute(name, text);
  }
}

/** url("data:image/svg+xml,...") からSVGの文字列を取り出す。できなければ null */
function decodeDataSvg(value: string): string | null {
  // meta は ";charset=utf-8" や ";base64"、body は中身
  const match = /data:image\/svg\+xml([^,]*),(.*)/is.exec(value);
  if (!match) return null;
  const [, meta = "", body = ""] = match;
  if (body.length > MAX_DATA_SVG_LENGTH) return null;

  try {
    if (/;base64/i.test(meta)) {
      // 末尾に残った url(...) の閉じカッコと引用符を外してから戻す
      return atob(body.replace(/["')\s]+$/, ""));
    }
    // %3C などを < に戻す。\" はブラウザが付けたエスケープなので " に戻す
    return decodeURIComponent(body).replaceAll('\\"', '"');
  } catch {
    // 壊れたデータだった。調べられないだけなので、×ではない扱いにする
    return null;
  }
}
