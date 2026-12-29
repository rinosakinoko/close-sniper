import type { Fixture } from "../../fixture.ts";

// 【正解は未定】targets は「検出する」と決めた場合の仮の値。「検出しない」と決めたら [] にする。
// 決めること: 手では押せないが、CloseSniper は要素に直接イベントを送るので押せる可能性がある。候補に出すか。
export default {
  description: "X11: 透明な広告リンクに覆われた×（見えるが、手で押すと広告に飛ぶ）",
  viewport: { width: 390, height: 760 },
  targets: ["#target"],
} satisfies Fixture;
