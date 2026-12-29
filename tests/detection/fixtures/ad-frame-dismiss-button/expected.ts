import type { Fixture } from "../../fixture.ts";

export default {
  description: "実例: クロスオリジン iframe の中の「閉じる」（iframe の中のページだけを再現。固定配置の祖先なし）",
  viewport: { width: 390, height: 760 },
  targets: ["#dismiss-button-element"],
} satisfies Fixture;
