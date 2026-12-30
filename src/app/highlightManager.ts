import type { PositionedCandidate } from "../core/findCloseCandidates/index.js";
import candidateCss from "./candidate-marker.css";

export class HighlightManager {
  // 最後のdestroyの全数調査で確実にremoveするために、weakmapではなく普通のmapで保持する。
  private readonly styleInjectedDocMap = new Map<Document, HTMLStyleElement>();
  private readonly HIGHLIGHT_CLASS = "close-sniper-candidate";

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
    this.styleInjectedDocMap.forEach((style) => style.remove());
    this.styleInjectedDocMap.clear(); // weakMapではないので、iframeが消えても参照が残っている場合があるので参照をクリアする
  }

  private injectStyles(doc: Document = document) {
    const existing = this.styleInjectedDocMap.get(doc);
    if (existing?.isConnected) return;

    // eslintではUnnecessary conditionalって警告が出るけど実際特殊な状況下ではnullになることがあるので、nullチェックは残す
    const container = doc.head ?? doc.documentElement ?? doc.body;
    if (!container) return;

    const style = doc.createElement("style");
    style.textContent = candidateCss;
    container.appendChild(style);
    this.styleInjectedDocMap.set(doc, style);
  }

  /**
   * WeakMapではないので、定期的に破棄されたやつがいないか確認してクリーンに保つ
   */
  private refreshStyleInjectedDocs() {
    for (const [doc, style] of this.styleInjectedDocMap) {
      // styleが実際のDOMに接続されていないか、docのwindowが破棄されている場合は削除する
      if (!style.isConnected || !doc.defaultView) {
        style.remove();
        this.styleInjectedDocMap.delete(doc);
      }
    }
  }
}
