import { getScoreAndReason } from "./getScore.js";
import { preFilter } from "./preFilter.js";
import type { Candidate, PositionedCandidate } from "./types.js";

const MIN_SCORE = 65;

export type { PositionedCandidate as CloseCandidate };

export function findCloseCandidatesDeep(
  root: Document = document,
  offsetLeft = 0,
  offsetTop = 0,
  depth = 0,
): PositionedCandidate[] {
  const results: PositionedCandidate[] = findCloseCandidates(root).map((c) => ({
    ...c,
    offsetLeft,
    offsetTop,
  }));

  if (depth >= 6) return results; // 深すぎる入れ子は打ち切る

  for (const frame of root.querySelectorAll("iframe")) {
    let doc: Document | null = null;
    try {
      doc = frame.contentDocument; // 別オリジンなら null
    } catch {
      doc = null;
    }
    if (!doc) continue;

    const r = frame.getBoundingClientRect();
    results.push(
      ...findCloseCandidatesDeep(
        doc,
        offsetLeft + r.left,
        offsetTop + r.top,
        depth + 1,
      ),
    );
  }

  return results.sort((a, b) => b.score - a.score);
}

export function findCloseCandidates(root: Document = document): Candidate[] {
  const elems = [...root.querySelectorAll("*")];
  const fixedCache = new WeakMap<Element, boolean>();
  const scored = elems
    .filter(preFilter)
    .map((elem) => ({
      elem,
      ...getScoreAndReason(elem, fixedCache),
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

export function debugFindCloseCandidatesDeep(
  root: Document = document,
  offsetLeft = 0,
  offsetTop = 0,
  depth = 0,
): (PositionedCandidate & { deletedByPreFilter: boolean })[] {
  const results: (PositionedCandidate & { deletedByPreFilter: boolean })[] =
    debugFindCloseCandidates(root).map((c) => ({
      ...c,
      offsetLeft,
      offsetTop,
    }));

  // if (depth >= 6) return results; // 深すぎる入れ子は打ち切る

  for (const frame of root.querySelectorAll("iframe")) {
    let doc: Document | null = null;
    try {
      doc = frame.contentDocument; // 別オリジンなら null
    } catch {
      doc = null;
    }
    if (!doc) continue;

    const r = frame.getBoundingClientRect();
    results.push(
      ...debugFindCloseCandidatesDeep(
        doc,
        offsetLeft + r.left,
        offsetTop + r.top,
        depth + 1,
      ),
    );
  }

  return results.sort((a, b) => b.score - a.score);
}

export function debugFindCloseCandidates(
  root: Document = document,
): (Candidate & { deletedByPreFilter: boolean })[] {
  const elems = [...root.querySelectorAll("*")];
  const fixedCache = new WeakMap<Element, boolean>();
  const scored = elems
    .map((elem) => ({
      elem,
      ...getScoreAndReason(elem, fixedCache),
      kind: "element" as const,
      deletedByPreFilter: !preFilter(elem),
    }))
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
