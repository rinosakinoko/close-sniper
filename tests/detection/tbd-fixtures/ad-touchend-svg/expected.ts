import type { Fixture } from "../../fixture.ts";

// 【正解は未定】targets は「検出する」と決めた場合の仮の値。「検出しない」と決めたら [] にする。
// 決めること: 見つけても、PCでは touch イベントを合成しないと押せない。押せない×も候補に出すか。
export default {
  description: "B07: touchend だけで閉じる×（div + SVG。文字・class のヒントなし）",
  viewport: { width: 390, height: 760 },
  targets: ["#target"],
  requiresHook: true,
} satisfies Fixture;
