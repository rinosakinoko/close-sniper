import type { Fixture } from "../../fixture.ts";

// 【正解は未定】targets は「検出する」と決めた場合の仮の値。「検出しない」と決めたら [] にする。
// 決めること: 今は画面外の要素を preFilter で除外している。画面外の×も候補に出すか。
export default {
  description: "G09: 画面の右外にある「⊗」（画面を横向きにしないと見えない）",
  viewport: { width: 390, height: 760 },
  targets: ["#target"],
} satisfies Fixture;
