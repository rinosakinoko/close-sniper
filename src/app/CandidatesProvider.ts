import type { PositionedCandidate } from "../core/findCloseCandidates/types.js";
import { findCloseCandidatesDeep, fire } from "../core/index.js";
import { createRandomId } from "../utils/randomId.js";
import type { CandidateView } from "./CandidatesManager.js";

export type CandidatesProviderOptions = {
  onClearCandidates?: (candidates: CandidatesMap) => void;
  onAfterRefresh?: (candidates: CandidatesMap) => void;
};
/**
 * すべて非同期
 */
export interface CandidatesProvider {
  fetch(opts?: { excludeFired?: boolean }): Promise<CandidateView[]>; // 探して塗るまで
  focus(c: CandidateView | null): void; // Remote なら focus 命令を送る
  fire(c: CandidateView): Promise<boolean>;
  clear(): void; // 塗りを消す
}

type CandidatesMap = Map<string, PositionedCandidate>;
export class LocalCandidateProvider implements CandidatesProvider {
  private found: CandidatesMap = new Map(); // 探した部品
  private firedElems: WeakSet<Element> = new WeakSet();
  private onClearCandidates: ((candidates: CandidatesMap) => void) | null =
    null;
  private onAfterRefresh: ((candidates: CandidatesMap) => void) | null = null;
  private _cancelFocus: (() => void) | null = null;

  constructor({
    onClearCandidates,
    onAfterRefresh,
  }: CandidatesProviderOptions = {}) {
    this.onClearCandidates = onClearCandidates ?? null;
    this.onAfterRefresh = onAfterRefresh ?? null;
  }

  async fetch({ excludeFired }: { excludeFired?: boolean } = {}): Promise<
    CandidateView[]
  > {
    if (!excludeFired) this.firedElems = new WeakSet(); // 新しい検索ならリセット
    this.found.clear();
    const found = findCloseCandidatesDeep(); // 探す部品(core)
    if (excludeFired) {
      found
        .filter((c) => !this.firedElems.has(c.elem))
        .forEach((c) => this.found.set(createRandomId(), c));
    } else {
      found.forEach((c) => this.found.set(createRandomId(), c));
    }

    this.onAfterRefresh?.(this.found);

    return Array.from(this.found, toView);
  }

  async fire(c: CandidateView) {
    const f = this.found.get(c.key);
    if (!f) {
      return false;
    }
    const result = fire(f.elem);
    if (result) this.firedElems.add(f.elem);
    return result;
  }

  focus(_c: CandidateView | null) {
    // liteでは、照準をReticleManagerが直接追跡するので実装不要
    // const elem = c ? this.found.get(c.key)?.elem : null;
    // if (!elem) return;
    // if (this.focused || this.rafId !== null) return;
    // this.focused = true;
    // let last = "";
    // const tick = () => {
    //   if (!this.focused) return;
    //   this.rafId = null;
    //   const r = elem.getBoundingClientRect();
    //   const key = `${Math.round(r.x)},${Math.round(r.y)},${Math.round(r.width)},${Math.round(r.height)}`;
    //   if (key !== last) {
    //     // 1px以上変わったときだけ送る
    //     last = key;
    //   }
    //   this.rafId = requestAnimationFrame(tick);
    // };
    // this._cancelFocus = () => {
    //   this.focused = false;
    //   if (this.rafId !== null) {
    //     cancelAnimationFrame(this.rafId);
    //     this.rafId = null;
    //   }
    // };
    // tick();
  }

  destroy() {
    this._cancelFocus?.();
    this.clear();
  }

  clear() {
    this.onClearCandidates?.(this.found);
    this.found.clear();
  }
}

function toView([key, c]: [string, PositionedCandidate]): CandidateView {
  return {
    key,
    score: c.score,
    reasons: c.reasons,
    getRect: () => {
      if (!c.elem.isConnected) return null;
      const off = c.frameOffset();
      if (!off) return null;
      const r = c.elem.getBoundingClientRect();
      return {
        x: r.x + off.x,
        y: r.y + off.y,
        width: r.width,
        height: r.height,
      };
    },
  };
}
