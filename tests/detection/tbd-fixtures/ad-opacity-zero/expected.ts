import type { Fixture } from "../../fixture.ts";

// 【正解は未定】targets は「検出する」と決めた場合の仮の値。「検出しない」と決めたら [] にする。
// 決めること: 見えないが押せば閉じる。今は preFilter で除外している。見えない×も候補に出すか。
export default {
  description: "X10: opacity: 0 で見えない×が、広告の上に重なっている",
  viewport: { width: 390, height: 760 },
  targets: ["#target"],
} satisfies Fixture;
