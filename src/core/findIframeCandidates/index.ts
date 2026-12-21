import { getScoreAndReason } from "./getScore.js";
import type { Candidate } from "./types.js";

export type { Candidate as IframeCandidate };
const MIN_SCORE = 65;
export function findIframeCandidates(root: Document = document): Candidate[] {
  if (hasInputFields(root)) return [];

  const iframes = [...root.querySelectorAll("iframe")];
  const fixedCache = new WeakMap<Element, boolean>();

  const scored = iframes
    .map((iframe) => ({
      iframe,
      ...getScoreAndReason(iframe, fixedCache),
    }))
    .filter((c) => c.score >= MIN_SCORE)
    .filter((c) => c.hasKeyRule)
    .filter((c) => !c.hasNGRule)
    .sort((a, b) => b.score - a.score);

  return scored;
}

/*
 パスワードやクレカ入力欄がある場合は、iframeを閉じるのは危険なので、候補から除外する
*/
function hasInputFields(root: Document): boolean {
  return !!root.querySelector(
    'input[type=password], input[autocomplete^="cc-"], input[name*="card" i]',
  );
}
