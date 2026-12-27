import type { RectData } from "../transport/protocol.js";
import type { CandidateProvider } from "./CandidatesProvider/interface.js";

/**
 * @property key Lite: 連番 / Elite: agentId + candidateId
 * @property score スコア。大きいほど優先度が高い
 * @property reasons デバッグ用の理由の文字列。表示するだけで処理には使わない
 * @property getRect() トップ基準の矩形。描くたびに呼ぶ
 */
export type CandidateView = {
  key: string;
  score: number;
  reasons: string[];
  getRect(): RectData | null;
};

export type CandidatesManagerInitOpts = {
  onSetFocus?: (candidate: CandidateView | null) => void;
};

export class CandidatesManager {
  private readonly provider: CandidateProvider;
  private candidates: CandidateView[] | null = null;
  private focusedIdx = 0;
  private onSetFocus: ((candidate: CandidateView | null) => void) | null = null;
  private refreshing: Promise<number | null> | null = null;
  private generation = 0; // 検索の世代。検索中に古い検索が終わった場合は無視するために使う

  constructor(
    provider: CandidateProvider,
    {
      onSetFocus,
    }: CandidatesManagerInitOpts = {} /* オプションなしでも動かせるように */,
  ) {
    this.provider = provider;

    this.onSetFocus = onSetFocus ?? null;
  }

  /**
   *
   * @param opts
   * @returns 見つかった候補の数を返す。検索中なら、実行中の検索と同じ結果を返す。取り消されたときはnullを返す
   */
  refresh(opts?: { excludeFired?: boolean }): Promise<number | null> {
    // すでに検索中なら、検索中のPromiseを返す。検索前なら、検索を開始してPromiseを返す
    if (this.refreshing) return this.refreshing;
    const p = this._refresh(opts).finally(() => {
      if (this.refreshing === p) this.refreshing = null; // 検索が終了したときに自分自身のものだったら破棄する。this.refreshing === pで自分が取り消し済みでないかを確認してから消している。ここがfalseなら自分は取り消されているので何もしない
    });
    this.refreshing = p;
    return p;
  }

  private async _refresh(opts?: {
    excludeFired?: boolean;
  }): Promise<number | null> {
    this.clear();
    const gen = ++this.generation; // 検索の世代を更新
    const list = await this.provider.fetch(opts);
    if (gen !== this.generation) return null; // awaitの途中でclearされたので結果を捨てる
    this.candidates = list.sort((a, b) => b.score - a.score);
    this.provider.setHighlight(true);
    this.focusedIdx = 0;
    this.focus(this.focusedCandidate);
    return this.candidates.length;
  }

  private focus(c: CandidateView | null) {
    this.provider.focus(c); // FrameAgent に見張りを頼む
    this.onSetFocus?.(c); // CloseSniper が照準を移す
  }

  /** 検索結果を破棄する。検索中のPromiseがあれば取り消す */
  clear() {
    this.generation++; // 検索の世代を更新して、途中で終わった検索結果を無効化する
    this.refreshing = null; // 検索中のPromiseを破棄する
    this.provider.clear(); // 検索中の取り消しも Provider に伝える
    if (!this.candidates) return;
    this.focus(null);
    this.candidates = null;
    this.focusedIdx = 0;
  }

  /*** 現在の候補の中で、次の候補にフォーカスを移す
   * @return フォーカスされた候補、candidatesが空ならnull
   */
  next(): CandidateView | null {
    if (!this.candidates) return null;

    const lastIdx = this.candidates.length - 1;
    const nextIdx = this.focusedIdx + 1;
    this.focusedIdx = nextIdx > lastIdx ? 0 : nextIdx;
    this.provider.focus(this.focusedCandidate);

    this.onSetFocus?.(this.focusedCandidate);
    return this.focusedCandidate;
  }

  prev(): CandidateView | null {
    if (!this.candidates) return null;

    const lastIdx = this.candidates.length - 1;
    const prevIdx = this.focusedIdx - 1;
    this.focusedIdx = prevIdx < 0 ? lastIdx : prevIdx;

    this.provider.focus(this.focusedCandidate);
    this.onSetFocus?.(this.focusedCandidate);
    return this.focusedCandidate;
  }

  fire(c: CandidateView): Promise<boolean> {
    return this.provider.fire(c);
  }

  get focusedCandidate(): CandidateView | null {
    return this.candidates?.[this.focusedIdx] ?? null;
  }

  get allCandidates(): readonly CandidateView[] | null {
    return this.candidates;
  }

  get candidateCount(): number {
    return this.candidates?.length ?? 0;
  }

  get hasCandidates(): boolean {
    return this.candidates !== null && this.candidates.length > 0;
  }

  destroy() {
    this.clear();
    this.provider.destroy();
  }
}
