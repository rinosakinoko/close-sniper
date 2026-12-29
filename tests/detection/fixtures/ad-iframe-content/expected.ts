import type { Fixture } from "../../fixture.ts";

export default {
  description: "F20: ×は iframe の外、広告の中身は iframe の中（×に class のヒントなし）",
  viewport: { width: 390, height: 760 },
  targets: ["#target"],
} satisfies Fixture;
