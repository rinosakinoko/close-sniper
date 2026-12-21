import { findIframeCandidates } from "./core/index.js";
import { createOverlay } from "./cursor.js";

const results = findIframeCandidates();

console.table(
  results.map((c) => ({
    score: c.score,
    tag: c.iframe.tagName,
    text: c.iframe.textContent?.trim().slice(0, 10),
    reasons: c.reasons.join(" / "),
  })),
);

const o = createOverlay();
// 上位の候補を赤枠で囲んで、見た目でも確認する
results.slice(0, 5).forEach((c) => {
  // iframeはオーバレイで覆ってみるのもあり。わかりやすくするためにね
  const style = (c.iframe as HTMLElement).style;
  style.border = `8px solid ${"#ff9900"}`;
  style.outline = `3px solid black`;
  style.borderRadius = "4px";
  const rect = c.iframe.getBoundingClientRect();
  o.addReticle(rect.x + rect.width / 2, rect.y + rect.height / 2);
});

// コンソールから何度でも呼べるようにしておく
(window as any).closeSniper = { findIframeCandidates, results };
