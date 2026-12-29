import type { Fixture } from "../../fixture.ts";

export default {
  description: "R03: 中身が空の button（背景画像で×。class がヒント）",
  viewport: { width: 390, height: 760 },
  targets: [".smarttag-adx-inst__close-btn"],
} satisfies Fixture;
