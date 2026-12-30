import { findCloseCandidatesDeep, type CloseCandidate } from "../core/index.js";

export type CloseCandidatesManagerInitOpts = {
  refreshOnInit?: boolean;
  onClearCandidates?: (candidates: CloseCandidate[]) => void;
  onAfterRefresh?: (candidates: CloseCandidate[]) => void;
  onSetFocus?: (candidate: CloseCandidate | null) => void;
};
export class CloseCandidatesManager {
  private candidates: CloseCandidate[] | null = null;
  private focusedIdx = 0;
  private readonly onClearCandidates:
    | ((candidates: CloseCandidate[]) => void)
    | null = null;
  private readonly onAfterRefresh:
    | ((candidates: CloseCandidate[]) => void)
    | null = null;
  private readonly onSetFocus:
    | ((candidate: CloseCandidate | null) => void)
    | null = null;

  constructor(
    {
      refreshOnInit = false,
      onClearCandidates,
      onAfterRefresh,
      onSetFocus: onChangeFocus,
    }: CloseCandidatesManagerInitOpts = {} /* オプションなしでも動かせるように */,
  ) {
    this.onClearCandidates = onClearCandidates ?? null;
    this.onAfterRefresh = onAfterRefresh ?? null;
    this.onSetFocus = onChangeFocus ?? null;
    if (refreshOnInit) this.refreshCandidates();
  }

  /*** 検索または候補を更新する
   * @param shouldExclude 候補を除外する関数。trueを返すと除外される
   * @return 見つかった候補の数
   */
  refreshCandidates(shouldExclude?: (c: CloseCandidate) => boolean): number {
    this.clearCandidates();
    const rawList = findCloseCandidatesDeep();
    const cList = shouldExclude
      ? rawList.filter((c) => !shouldExclude(c))
      : rawList;
    if (cList.length === 0) return 0;

    this.candidates = cList;
    this.focusedIdx = 0;

    this.onAfterRefresh?.(this.candidates);
    this.onSetFocus?.(this.focusedCandidate);
    return this.candidates.length;
  }

  clearCandidates() {
    if (!this.candidates) return;
    this.onClearCandidates?.(this.candidates);
    this.candidates = null;
    this.focusedIdx = 0;
  }

  /*** 現在の候補の中で、次の候補にフォーカスを移す
   * @return フォーカスされた候補、candidatesが空ならnull
   */
  setFocusToNextCandidate(): CloseCandidate | null {
    if (!this.candidates) return null;

    const lastIdx = this.candidates.length - 1;
    const nextIdx = this.focusedIdx + 1;
    this.focusedIdx = nextIdx > lastIdx ? 0 : nextIdx;

    this.onSetFocus?.(this.focusedCandidate);
    return this.focusedCandidate;
  }

  setFocusToPrevCandidate(): CloseCandidate | null {
    if (!this.candidates) return null;

    const lastIdx = this.candidates.length - 1;
    const prevIdx = this.focusedIdx - 1;
    this.focusedIdx = prevIdx < 0 ? lastIdx : prevIdx;

    this.onSetFocus?.(this.focusedCandidate);
    return this.focusedCandidate;
  }

  get focusedCandidate(): CloseCandidate | null {
    return this.candidates?.[this.focusedIdx] ?? null;
  }

  get allCandidates(): readonly CloseCandidate[] | null {
    return this.candidates;
  }

  get candidateCount(): number {
    return this.candidates?.length ?? 0;
  }

  get hasCandidates(): boolean {
    return this.candidates !== null && this.candidates.length > 0;
  }
}
