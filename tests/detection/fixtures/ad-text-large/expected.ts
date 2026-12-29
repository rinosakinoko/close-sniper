import type { Fixture } from "../../fixture.ts";

export default {
  description: "G06: 28px の大きい「閉じる」（大きさで除外してはいけない）",
  viewport: { width: 390, height: 760 },
  targets: ["#target"],
} satisfies Fixture;
