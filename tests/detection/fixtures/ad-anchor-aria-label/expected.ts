import type { Fixture } from "../../fixture.ts";

export default {
  description: "R11: <a href=\"javascript:;\" aria-label=\"広告を閉じる\">×（リンク扱いで除外してはいけない）",
  viewport: { width: 390, height: 760 },
  targets: ["#target"],
} satisfies Fixture;
