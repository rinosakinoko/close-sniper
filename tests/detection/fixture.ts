export type Fixture = {
  description: string;
  viewport: { width: number; height: number };
  /** 押すべき要素のセレクタ。空なら「候補ゼロ」が正解 */
  targets: string[];
};
