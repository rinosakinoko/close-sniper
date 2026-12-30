import type { PositionedCandidate } from "../core/findCloseCandidates/index.js";
import { addStyles } from "../ui/index.js";
import candidateCss from "./candidate-marker.css";

export class HighlightManager {
  // 最後のdestroyの全数調査で確実にremoveするために、weakmapではなく普通のmapで保持する。

  private readonly HIGHLIGHT_CLASS = "close-sniper-candidate";
  private readonly styleCleanups = new Map<Document, () => void>();

  constructor() {}

  highlight(c: PositionedCandidate | PositionedCandidate[]) {
    this.refreshStyleInjectedDocs();
    if (Array.isArray(c)) {
      c.forEach((c) => this.highlightSingle(c));
    } else {
      this.highlightSingle(c);
    }
  }

  private highlightSingle(c: PositionedCandidate) {
    const doc = c.elem.ownerDocument;
    this.injectStyles(doc);
    c.elem.classList.add(this.HIGHLIGHT_CLASS);
  }

  clearHighlight(c: PositionedCandidate | PositionedCandidate[]) {
    if (Array.isArray(c)) {
      c.forEach((c) => {
        c.elem.classList.remove(this.HIGHLIGHT_CLASS);
      });
    } else {
      c.elem.classList.remove(this.HIGHLIGHT_CLASS);
    }
  }

  destroy() {
    this.styleCleanups.forEach((cleanup) => cleanup());
    this.styleCleanups.clear(); // weakMapではないので、iframeが消えても参照が残っている場合があるので参照をクリアする
  }

  private injectStyles(doc: Document) {
    if (this.styleCleanups.has(doc)) return;
    if (!doc.defaultView) return;
    this.styleCleanups.set(doc, addStyles(doc, candidateCss));
  }

  /**
   * WeakMapではないので、定期的に破棄されたやつがいないか確認してクリーンに保つ
   */
  private refreshStyleInjectedDocs() {
    for (const [doc, cleanup] of this.styleCleanups) {
      if (doc.defaultView) continue;
      cleanup();
      this.styleCleanups.delete(doc);
    }
  }
}
