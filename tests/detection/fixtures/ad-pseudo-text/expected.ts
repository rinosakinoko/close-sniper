import type { Fixture } from "../../fixture.ts";

export default {
  description: "中身が空のdivに、::before の文字で「広告を閉じる」と表示",
  viewport: { width: 390, height: 760 },
  targets: ["#pfx_interstitial_close"],
} satisfies Fixture;
