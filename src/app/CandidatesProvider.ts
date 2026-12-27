import type { PositionedCandidate } from "../core/findCloseCandidates/types.js";
import { findCloseCandidatesDeep, fire } from "../core/index.js";
import { createRandomId } from "../utils/randomId.js";
import type { CandidateView } from "./CandidatesManager.js";
import { HighlightManager } from "./highlightManager.js";

/**
 * すべて非同期
 */
export interface CandidatesProvider {
  fetch(opts?: { excludeFired?: boolean }): Promise<CandidateView[]>; // 探して塗るまで
  focus(c: CandidateView | null): void; // Remote なら focus 命令を送る
  setHighlight(on: boolean): void; // 塗る
  fire(c: CandidateView): Promise<boolean>;
  clear(): void; // 塗りを消す
  destroy(): void;
}

type CandidatesMap = Map<string, PositionedCandidate>;

/**
 * Local版なので偽造Promiseを返す
 */
export class LocalCandidateProvider implements CandidatesProvider {
  private readonly hm = new HighlightManager();
  private found: CandidatesMap = new Map(); // 探した部品
  private firedElems: WeakSet<Element> = new WeakSet();

  constructor() {}

  fetch({ excludeFired }: { excludeFired?: boolean } = {}): Promise<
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

    // [...this.found.entries().map(toView)]は新しい書き方なのでiOS対応のためにArray.fromを使う
    return Promise.resolve(Array.from(this.found, toView));
  }

  fire(c: CandidateView) {
    const f = this.found.get(c.key);
    if (!f) {
      return Promise.resolve(false);
    }
    const result = fire(f.elem);
    if (result) this.firedElems.add(f.elem);
    return Promise.resolve(result);
  }

  focus(_c: CandidateView | null) {
    // liteでは、照準をReticleManagerが直接追跡するので実装不要
  }

  setHighlight(on: boolean) {
    const candidates = [...this.found.values()];
    if (on) this.hm.highlight(candidates);
    else this.hm.clearHighlight(candidates);
  }

  destroy() {
    this.clear();
    this.hm.destroy();
  }

  clear() {
    this.setHighlight(false);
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
