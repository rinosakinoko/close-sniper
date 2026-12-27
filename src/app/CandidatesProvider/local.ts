import type { PositionedCandidate } from "../../core/findCloseCandidates/types.js";

import type { CandidateView } from "./../CandidatesManager.js";

import type { CandidateProvider } from "./interface.js";
import { CandidateStore } from "./store.js";
/**
 * Local版なので偽造Promiseを返す
 */
export class LocalCandidateProvider implements CandidateProvider {
  private readonly store = new CandidateStore();

  constructor() {}

  fetch({ excludeFired }: { excludeFired?: boolean } = {}): Promise<
    CandidateView[]
  > {
    const list = [...this.store.search(excludeFired)].map(toView);
    this.store.setHighlight(true);
    return Promise.resolve(list);
  }

  fire(c: CandidateView) {
    return Promise.resolve(this.store.fire(c.key));
  }

  focus(_c: CandidateView | null) {}

  setHighlight(on: boolean) {
    this.store.setHighlight(on);
  }

  destroy() {
    this.store.destroy();
  }

  clear() {
    this.store.clear();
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
