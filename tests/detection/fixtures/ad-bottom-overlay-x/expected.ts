import type { Fixture } from "../../fixture.ts";

export default {
  description: "R23: 画面下のオーバーレイ広告の button「×」（aria-label・class・onclick 属性あり）",
  viewport: { width: 390, height: 760 },
  targets: [".sp-overlay-close"],
} satisfies Fixture;
