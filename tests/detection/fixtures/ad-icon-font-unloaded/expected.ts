import type { Fixture } from "../../fixture.ts";

export default {
  description: "R13: div > i.fa-times（アイコンフォントは読み込まれていない）",
  viewport: { width: 390, height: 760 },
  targets: [".popup-content-close"],
} satisfies Fixture;
