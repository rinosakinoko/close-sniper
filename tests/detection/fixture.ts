/**
 * テスト用のフィクスチャの型定義
 *
 * @property description テストの説明
 * @property viewport テスト時のブラウザのビューポートサイズ
 * @property targets 押すべき要素のセレクタ。空なら「候補ゼロ」が正解
 * @property requiresHook    hookがないと見つけられない例だけ true
 */
export type Fixture = {
  description: string;
  viewport: { width: number; height: number };
  targets: string[];
  requiresHook?: boolean;
};
