import type { Fixture } from "../../fixture.ts";

export default {
  description: "R20: 背景が透明で、暗い広告の上に黒い×（見えにくい）",
  viewport: { width: 390, height: 760 },
  targets: ["#geniee_overlay_close"],
} satisfies Fixture;
