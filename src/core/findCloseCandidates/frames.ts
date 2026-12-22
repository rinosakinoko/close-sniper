export type DocEntry = { doc: Document; frames: HTMLIFrameElement[] };

/**
 * 同一オリジンでたどれるドキュメントを、外側から順に列挙する
 * @param root 起点のドキュメント。通常は document
 * @param frames トップから root に至るまでの iframe の連なり(外側→内側)。再帰用なので通常は省略
 * @param maxDepth 入れ子の最大深さ。これより深いものは打ち切る
 * @returns 各ドキュメントと、そこに至るまでの iframe の連なり
 */
export function* walkDocs(
  root: Document = document,
  frames: HTMLIFrameElement[] = [],
  maxDepth = 10,
): Generator<DocEntry> {
  yield { doc: root, frames };
  if (frames.length >= maxDepth) return; // 深すぎる入れ子は打ち切る

  for (const frame of root.querySelectorAll("iframe")) {
    const r = frame.getBoundingClientRect();
    const view = root.defaultView!;
    if (r.width <= 0 || r.height <= 0) continue; // サイズ0
    if (r.bottom < 0 || r.top > view.innerHeight) continue; // 画面外
    if (r.right < 0 || r.left > view.innerWidth) continue;

    let doc: Document | null = null;
    try {
      doc = frame.contentDocument; // 別オリジンなら null か例外
    } catch {} // doc がnullか例外なら、if文が実行されずに次のループになる
    if (doc) yield* walkDocs(doc, [...frames, frame], maxDepth);
  }
}

/** iframeの並びから、今現在最新のトップ基準のオフセットを計算する
 *
 * 使い方はこんな感じ👇️
 *```js
 * const { x, y } = frameOffset(c.frames);
 * const r = c.elem.getBoundingClientRect();
 * drawHighlight(r.left + x, r.top + y, r.width, r.height);
 * ```
 */

export function frameOffset(frames: HTMLIFrameElement[]): {
  x: number;
  y: number;
} {
  let x = 0;
  let y = 0;
  for (const f of frames) {
    const r = f.getBoundingClientRect();
    const cs = f.ownerDocument.defaultView!.getComputedStyle(f);
    // getBoundingClientRect は border の外側の座標なので、border の幅(clientLeft)と padding を足して、中身の表示領域の左上を求める
    x += r.left + f.clientLeft + parseFloat(cs.paddingLeft);
    y += r.top + f.clientTop + parseFloat(cs.paddingTop);
  }
  return { x, y };
}
