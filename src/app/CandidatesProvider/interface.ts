import type { CandidateView } from "./../CandidatesManager.js";

/**
 * すべて非同期
 */
export interface CandidateProvider {
  fetch(opts?: { excludeFired?: boolean }): Promise<CandidateView[]>; // 探して塗るまで
  focus(c: CandidateView | null): void; // Remote なら focus 命令を送る
  setHighlight(on: boolean): void; // 塗る
  fire(c: CandidateView): Promise<boolean>;
  clear(): void; // 塗りを消す
  destroy(): void;
}
