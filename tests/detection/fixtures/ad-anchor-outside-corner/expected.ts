import type { Fixture } from "../../fixture.ts";

export default {
  description: "R12: 枠の右上の外にはみ出した <a href=\"javascript:;\">×",
  viewport: { width: 390, height: 760 },
  targets: [".__isboostCloseBtnRight"],
} satisfies Fixture;
