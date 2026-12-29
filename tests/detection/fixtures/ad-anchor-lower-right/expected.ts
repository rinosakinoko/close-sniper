import type { Fixture } from "../../fixture.ts";

export default {
  description: "実例: 右下の固定広告（中身は iframe）の左上にはみ出した <a href=\"javascript:;\">×",
  viewport: { width: 390, height: 760 },
  targets: [".__isboostCloseBtn"],
} satisfies Fixture;
