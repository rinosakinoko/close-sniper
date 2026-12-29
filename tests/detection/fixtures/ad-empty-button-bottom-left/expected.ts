import type { Fixture } from "../../fixture.ts";

export default {
  description: "R09: 左下の固定広告にある、中身が空の button（class がヒント）",
  viewport: { width: 390, height: 760 },
  targets: [".branchpop-button-close"],
} satisfies Fixture;
