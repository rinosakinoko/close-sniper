import type { Fixture } from "../../fixture.ts";

export default {
  description: "実例: マウスを追いかける広告の×（表示し終わって止まっている状態だけを再現）",
  viewport: { width: 390, height: 760 },
  targets: [".__isboostCloseBtn"],
} satisfies Fixture;
