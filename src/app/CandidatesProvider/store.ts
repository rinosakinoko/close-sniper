import type { PositionedCandidate } from "../../core/findCloseCandidates/types.js";
import { findCloseCandidatesDeep, fire } from "../../core/index.js";
import { createRandomId } from "../../utils/index.js";
import { HighlightManager } from "../highlightManager.js";

/**
 *
 * 探す・塗る・撃つが責任
 */
export class CandidateStore {
  private readonly hm = new HighlightManager();
  private readonly found = new Map<string, PositionedCandidate>();
  private firedElems = new WeakSet<Element>();

  search(excludeFired: boolean = false): [string, PositionedCandidate][] {
    if (!excludeFired) this.firedElems = new WeakSet(); // 新しい検索ならリセット
    this.found.clear();
    const found = findCloseCandidatesDeep();
    if (excludeFired) {
      found
        .filter((c) => !this.firedElems.has(c.elem))
        .forEach((c) => this.found.set(createRandomId(), c));
    } else {
      found.forEach((c) => this.found.set(createRandomId(), c));
    }

    // [...this.found.entries().map(toView)]は新しい書き方なのでiOS対応のためにArray.fromを使う
    return Array.from(this.found.entries());
  }

  setHighlight(on: boolean): void {
    const candidates = [...this.found.values()];
    if (on) this.hm.highlight(candidates);
    else this.hm.clearHighlight(candidates);
  }
  fire(key: string): boolean {
    const f = this.found.get(key);
    if (!f) {
      return false;
    }
    const result = fire(f.elem);
    this.firedElems.add(f.elem); // fireの戻り値にかかわらず追加する。サイト側でpreventDefautltされる可能性を考慮
    return result;
  }
  get(key: string): PositionedCandidate | undefined {
    return this.found.get(key);
  }

  clear(): void {
    /* 塗りを消してから found を空にする */
    this.setHighlight(false);
    this.found.clear();
  }
  destroy(): void {
    this.clear();
    this.hm.destroy();
  }
}
