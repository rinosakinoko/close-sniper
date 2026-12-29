import type { Fixture } from "../../fixture.ts";

// 【正解は未定】targets は「検出する」と決めた場合の仮の値。「検出しない」と決めたら [] にする。
// 決めること: 画面の範囲には入っているが、箱に隠れてユーザーには見えない。候補に出すか。
export default {
  description: "X13: スクロールする箱の中で、下に隠れて見えない×",
  viewport: { width: 390, height: 760 },
  targets: ["#target"],
} satisfies Fixture;
