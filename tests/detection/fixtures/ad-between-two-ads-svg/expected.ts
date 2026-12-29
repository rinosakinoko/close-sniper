import type { Fixture } from "../../fixture.ts";

export default {
  description: "実例: 縦に並んだ2つの広告の間にある、SVG の line 2本の×（全画面インタースティシャル）",
  viewport: { width: 390, height: 760 },
  targets: ["#btn-close-ad-interstitial"],
} satisfies Fixture;
