import type { Fixture } from "../../fixture.ts";

export default {
  description: "R04: 画面下の固定広告の外側にある button > div「×」（id がヒント）",
  viewport: { width: 390, height: 760 },
  targets: ["#gStickyClose"],
} satisfies Fixture;
