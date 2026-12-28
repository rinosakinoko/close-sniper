import { ATTR_CS_AGENT } from "../../transport/protocol.js";

export type DocEntry = { doc: Document; frames: HTMLIFrameElement[] };

/**
 * 深さ優先探索でドキュメントとそこに至るまでの経路を探し上げるジェネレータ
 * 内部で再帰的に呼び出して「長男▶長男▶長男」「長男▶長男▶次男」「長男▶次男▶長男」「長男▶次男▶次男」のように深さ優先探索を行う。今回は経路保存が必要なので深さ優先検索を採用
 *
 * todo: 関数内に死ぬほど補助コメントがあるのでとっととブログにでもまとめてきれいにしとく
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
  yield { doc: root, frames }; // 1.まずは自分を返す
  if (frames.length >= maxDepth) return; // 深すぎる入れ子は打ち切る

  // 2. 自分の子供たちを順に見ていく。
  for (const frame of root.querySelectorAll("iframe")) {
    // 表示されていないiframeの除外処理 ここから
    const r = frame.getBoundingClientRect();
    const view = root.defaultView;
    if (!view) continue; // そもそも描写されていない
    if (r.width <= 0 || r.height <= 0) continue; // サイズ0
    if (r.bottom < 0 || r.top > view.innerHeight) continue; // 画面外
    if (r.right < 0 || r.left > view.innerWidth) continue;
    // 表示されていないiframeの除外処理 ここまで

    let doc: Document | null = null;
    try {
      doc = frame.contentDocument; // 別オリジンなら null か例外
    } catch {
      /* ignore */
    } // doc がnullか例外なら、if文が実行されずに次のループになる
    // 3. yield* はジェネレータを展開して1個ずつ値を取り出して返す。再帰呼び出しで、maxDepthまでの深さのドキュメントを返す
    // "data-cs-agent" 属性が付いている場合は、すでにFrameAgentが入っているので、そこ以下のドキュメントは探索しない
    if (doc && !doc.documentElement.hasAttribute(ATTR_CS_AGENT))
      yield* walkDocs(doc, [...frames, frame], maxDepth);

    /*
    about:blankのiframe
    chrome: FrameAgentがいるので探索しない
    iOS: スクリプトが入らないので親がwalkDocsで探索する
    Lite: FrameAgentがいないので親がwalkDocsで探索する
    
    */
  }
}
/** iframeの並びから、今現在最新のトップ基準のオフセットを計算する
 * @param frames
 * @returns offset もしすでに画面から削除されているなどしてオフセットが算出できない場合はnullを返す
 *
 * 使い方はこんな感じ👇️
 *```ts
 * const offset = frameOffset(c.frames);
 * if (!offset) return;
 * const r = c.elem.getBoundingClientRect();
 * drawHighlight(r.left + offset.x, r.top + offset.y, r.width, r.height);
 * ```
 */
export function frameOffset(frames: HTMLIFrameElement[]): {
  x: number;
  y: number;
} | null {
  let x = 0;
  let y = 0;
  for (const f of frames) {
    const view = f.ownerDocument.defaultView;
    if (!view || !f.isConnected) return null;

    const r = f.getBoundingClientRect();
    const cs = view.getComputedStyle(f);
    // getBoundingClientRect は border の外側の座標なので、border の幅(clientLeft)と padding を足して、中身の表示領域の左上を求める
    x += r.left + f.clientLeft + parseFloat(cs.paddingLeft);
    y += r.top + f.clientTop + parseFloat(cs.paddingTop);
  }
  return { x, y };
}
