import type { Fixture } from "../../fixture.ts";

// 【正解は未定】targets は「検出する」と決めた場合の仮の値。「検出しない」と決めたら [] にする。
// 決めること: Lite版では中を見られない。拡張版だけ対応するか、全体として対象外にするか。
// 注意: 今の detection.test.ts は Shadow DOM の中の要素を targets に書けないので、ホスト要素を仮に置いている。
// ×を検出できるようになっても、ホストの contains() は中の×に対して false なので、テスト側の対応も要る。
export default {
  description: "X06: closed な Shadow DOM の中の×",
  viewport: { width: 390, height: 760 },
  targets: ["#host"],
} satisfies Fixture;
