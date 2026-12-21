import { debugFindCloseCandidatesDeep } from "./core/index.js";
import { createOverlay } from "./cursor.js";

const results = debugFindCloseCandidatesDeep();

console.table(
  results.map((c) => ({
    score: c.score,
    tag: c.elem.tagName,
    text: c.elem.textContent?.trim().slice(0, 10),
    deletedByPreFilter: c.deletedByPreFilter,
    hasKeyRule: c.hasKeyRule,
    reasons: c.reasons.join(" / "),
  })),
);

const o = createOverlay();
// 上位の候補を赤枠で囲んで、見た目でも確認する
results.forEach((c) => {
  // iframeはオーバレイで覆ってみるのもあり。わかりやすくするためにね
  const style = (c.elem as HTMLElement).style;
  style.border = `4px solid ${"#ff9900"}`;
  style.outline = `3px solid black`;
  style.borderRadius = "4px";
  const rect = c.elem.getBoundingClientRect();
  o.addReticle(rect.x + rect.width / 2, rect.y + rect.height / 2);
});

// コンソールから何度でも呼べるようにしておく
(window as any).closeSniper = { debugFindCloseCandidatesDeep, results };
