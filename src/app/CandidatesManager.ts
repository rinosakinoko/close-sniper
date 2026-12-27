import type { RectData } from "../transport/protocol.js";
import type { CandidatesProvider } from "./CandidatesProvider.js";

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
  private readonly provider: CandidatesProvider;
  private candidates: CandidateView[] | null = null;
  private focusedIdx = 0;
  private onSetFocus: ((candidate: CandidateView | null) => void) | null = null;
  private refreshing: Promise<number> | null = null;

  constructor(
    provider: CandidatesProvider,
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
   * @returns 見つかった候補の数を返す。検索中なら、実行中の検索と同じ結果を返す
   */
  refresh(opts?: { excludeFired?: boolean }): Promise<number> {
    // すでに検索中なら、検索中のPromiseを返す。検索前なら、検索を開始してPromiseを返す
    return (this.refreshing ??= this._refresh(opts).finally(() => {
      this.refreshing = null; // 検索が終了したら、refreshingをnullに戻す
    }));
  }

  private async _refresh(opts?: { excludeFired?: boolean }): Promise<number> {
    this.clear();
    const list = await this.provider.fetch(opts);
    this.candidates = list.sort((a, b) => b.score - a.score);
    this.provider.setHighlight(false);
    this.focusedIdx = 0;
    this.focus(this.focusedCandidate);
    return this.candidates.length;
  }

  private focus(c: CandidateView | null) {
    this.provider.focus(c); // FrameAgent に見張りを頼む
    this.onSetFocus?.(c); // CloseSniper が照準を移す
  }

  clear() {
    if (!this.candidates) return;
    this.provider.setHighlight(true);
    this.provider.clear();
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
}
