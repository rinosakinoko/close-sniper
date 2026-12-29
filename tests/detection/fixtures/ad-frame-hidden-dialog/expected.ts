import type { Fixture } from "../../fixture.ts";

export default {
  description: "実例: 動画広告の終了後の「閉じる」。透明で押せない確認ダイアログの「閉じる」「再開」は対象外（iframe の中のページだけを再現）",
  viewport: { width: 390, height: 760 },
  targets: ["#dismiss-button-element"],
} satisfies Fixture;
