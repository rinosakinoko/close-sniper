import type { Fixture } from "../../fixture.ts";

export default {
  description: "実例: 2つの広告が同時に出ていて、それぞれに×がある（クリックできる手がかりなし）",
  viewport: { width: 390, height: 760 },
  targets: ["#overlay_close_1134", "#overlay_close_1135"],
} satisfies Fixture;
