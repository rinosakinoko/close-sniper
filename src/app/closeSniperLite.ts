import { fire } from "./../core/index.js";

import {
  createUiHost,
  popToast,
  MenuManager,
  KeyboardManager,
} from "./../ui/index.js";

import candidateCss from "./candidate-marker.css";
import { CloseCandidatesManager } from "./closeCandidatesManager.js";

import { ReticleManager } from "./reticleManager.js";

export type CloseSniperLiteOptions = {
  onDestroy?: () => void;
  mode?: "quick" | "lite";
};
export class CloseSniperLite {
  private readonly uiHost;
  private readonly mm: MenuManager;
  private readonly rm: ReticleManager; // rmの処理はすべてccmのハンドラ内で行うようにする
  private readonly ccm: CloseCandidatesManager;
  private readonly km: KeyboardManager;
  private firedElems: WeakSet<Element> = new WeakSet();
  private readonly onDestroy: () => void;
  private readonly mode: "quick" | "lite";
  // 最後のdestroyの全数調査で確実にremoveするために、weakmapではなく普通のmapで保持する。
  // todo:ただこの仕事は、別のクラスに委譲することも考えて。ちょっと抱え込みすぎ
  private styleInjectedDocMap = new Map<Document, HTMLStyleElement>();

  // 二重終了防止フラグ
  private finished = false;
  private destroyed = false;

  constructor({ onDestroy, mode }: CloseSniperLiteOptions = {}) {
    this.onDestroy = onDestroy ?? (() => {});
    this.mode = mode ?? "lite";
    this.uiHost = createUiHost();
    this.rm = new ReticleManager();
    this.ccm = new CloseCandidatesManager({
      refreshOnInit: false,
      // 以下のハンドラはアロー関数でないとthisの対象がCloseSniperにならないので注意
      onAfterRefresh: (candidates) => {
        this.refreshStyleInjectedDocs();
        candidates.forEach((c) => {
          this.injectStyles(c.elem.ownerDocument); // iframe内の候補にもスタイルを注入する
          c.elem.classList.add("close-sniper-candidate");
        });
      },
      onClearCandidates: (candidates) => {
        candidates.forEach((c) => {
          c.elem.classList.remove("close-sniper-candidate");
        });
        this.rm.clear();
      },
      onSetFocus: (candidate) => {
        if (candidate) {
          this.rm.setTarget(candidate, this.uiHost.root);
        } else {
          this.rm.clear();
        }
      },
    });
    this.km = new KeyboardManager({
      isActivateKey: (e) => e.altKey && e.shiftKey && e.code === "KeyX", // Alt+Shift+X
      onActivateKey: () => this.readyAndAim(),
      onDeactivateKey: () => this.standDown(),
      keyMap: {
        ArrowRight: () => this.nextCandidate(),
        ArrowUp: () => this.prevCandidate(),
        ArrowLeft: () => this.prevCandidate(),
        ArrowDown: () => this.nextCandidate(),
        KeyL: () => this.nextCandidate(),
        KeyH: () => this.prevCandidate(),
        KeyK: () => this.prevCandidate(),
        KeyJ: () => this.nextCandidate(),
        Enter: () => this.fire(),
        NumpadEnter: () => this.fire(),
        Space: () => this.fire(),
      },
    });

    this.mm = new MenuManager({
      root: this.uiHost.root,
      onTapIcon: (isOpen) =>
        void (isOpen ? this.standDown() : this.readyAndAim()),
      onDragStart: () => this.standDown(),

      actions: [
        {
          text: "prev",
          className: "action-btn-prev",
          onClick: () => this.prevCandidate(),
        },
        {
          text: "FIRE!",
          className: "action-btn-fire",
          onClick: () => this.fire(),
        },
        {
          text: "next",
          className: "action-btn-next",
          onClick: () => this.nextCandidate(),
        },
      ],
    });
  }

  start() {
    if (this.mode === "quick") {
      return void this.readyAndAim();
    }
    this.litePopToast("悪質な広告に対して強烈な不満と断固たる反対を表明");
  }

  private injectStyles(doc: Document = document) {
    const existing = this.styleInjectedDocMap.get(doc);
    if (existing?.isConnected) return;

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

  /**
   * ページ内の候補を検索する
   * @returns 候補が見つかった場合はtrue、見つからなかった場合はfalse
   */
  private searchCandidates(): boolean {
    this.ccm.refreshCandidates(); // 新規に開くときはフィルターなし
    this.firedElems = new WeakSet(); // 毎回リセット
    if (this.ccm.hasCandidates) {
      popToast({
        root: this.uiHost.root,
        msg: `候補を ${this.ccm.candidateCount}件 見つけました`,
      });
      console.table(
        this.ccm.allCandidates?.map((c) => ({
          tag: c.elem.tagName,
          score: c.score,
          reason: c.reasons.join(", "),
          elem: c.elem,
          text: (c.elem as HTMLElement).innerText,
        })),
      );
      return true;
    }
    const msg = "候補が見つかりませんでした";
    this.quickFinish(msg);
    this.litePopToast(msg);
    return false;
  }

  private nextCandidate(): void {
    this.ccm.setFocusToNextCandidate();
  }

  private prevCandidate(): void {
    this.ccm.setFocusToPrevCandidate();
  }

  private readyAndAim() {
    const shouldOpen = this.searchCandidates();
    if (!shouldOpen) return;
    this.km.activate();
    this.mm.open();
  }
  private standDown() {
    this.ccm.clearCandidates();
    this.rm.clear();
    this.km.deactivate();
    this.mm.close();
    this.quickFinish();
  }
  private fire() {
    const candidates = this.ccm.focusedCandidate;
    if (candidates) {
      fire(candidates.elem);
      this.firedElems.add(candidates.elem);
    }
    if (this.ccm.refreshCandidates((c) => this.firedElems.has(c.elem)) > 0)
      return;

    const msg = "すべての候補に痛撃を与えました";
    this.quickFinish(msg);
    this.standDown();
    this.litePopToast(msg);
  }

  private quickFinish(msg?: string) {
    if (this.mode !== "quick" || this.finished) return;
    this.finished = true;
    this.mm.setVisible(false);
    this.km.deactivate();
    const msgMs = msg ? 3000 : 0;
    if (msg) popToast({ root: this.uiHost.root, msg, durationMs: msgMs });
    setTimeout(() => this.destroy(), msgMs);
  }

  private litePopToast(msg: string) {
    if (this.mode !== "lite") return;
    popToast({ root: this.uiHost.root, msg });
  }

  destroy() {
    if (this.destroyed) return;
    this.destroyed = true;
    this.mm.destroy();
    this.rm.clear();
    this.ccm.clearCandidates();
    this.km.destroy();
    this.uiHost.destroy();
    this.styleInjectedDocMap.forEach((style) => style.remove());
    this.styleInjectedDocMap.clear(); // weakMapではないので、iframeが消えても参照が残っている場合があるので参照をクリアする
    this.onDestroy();
  }
}
