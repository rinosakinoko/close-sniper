import type { Fixture } from "../../fixture.ts";

// 【正解は未定】targets は「検出する」と決めた場合の仮の値。「検出しない」と決めたら [] にする。
// 決めること: 要素に listener が付かないので、hook でも見分けられない。SVG の形や位置だけで拾うか。
export default {
  description: "B08: イベント委譲だけの×（listener は document にある。div + SVG。文字・class のヒントなし）",
  viewport: { width: 390, height: 760 },
  targets: ["#target"],
} satisfies Fixture;
