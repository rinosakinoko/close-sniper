import { walkDocs, frameOffset } from "./frames.js";

import { getScoreAndReason } from "./getScore.js";
import { preFilter } from "./preFilter.js";
import type { Candidate, PositionedCandidate } from "./types.js";

export type { PositionedCandidate } from "./types.js";
export { frameOffset } from "./frames.js";

/**
 * 同一オリジンのすべてのdocument（iframe含む）からcloseを取り出す。
 * @param root
 * @returns 閉じるボタンの候補と底に至るまでのiframeの道筋をまとめたもののリスト
 */
export function findCloseCandidatesDeep(
  root: Document = document,
): PositionedCandidate[] {
  const results: PositionedCandidate[] = [];
  for (const { doc, frames } of walkDocs(root)) {
    for (const c of findCloseCandidatesInDocument(doc))
      results.push({ ...c, frameOffset: () => frameOffset(frames) });
  }
  return results.sort((a, b) => b.score - a.score); // ソートは最後に1回だけ
}

const MIN_SCORE = 65;
/**
 * 各ドキュメント(topかiframe)の中から閉じるボタンの候補を絞り込んで返す
 * @param root
 * @returns
 */
function findCloseCandidatesInDocument(root: Document = document): Candidate[] {
  const elems = [...root.querySelectorAll("*")];
  const fixedCache = new WeakMap<Element, boolean>();
  const scored = elems
    .map((elem) => {
      const filtered = preFilter(elem);
      if (!filtered) return null;
      return { elem, ...filtered };
    })
    .filter((info) => info !== null)
    .map((info) => ({
      elem: info.elem,
      ...getScoreAndReason(info, fixedCache),
      kind: "element" as const,
    }))
    .filter((c) => c.score >= MIN_SCORE)
    .filter((c) => c.hasKeyRule)
    .sort((a, b) => b.score - a.score);

  // 内側に候補があれば、外側を捨てる
  const deduped = scored.filter(
    (outer) =>
      !scored.some(
        (inner) => inner !== outer && outer.elem.contains(inner.elem),
      ),
  );

  return deduped;
}
