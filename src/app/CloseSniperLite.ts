import { fire } from "./../core/index.js";

import {
  createUiHost,
  popToast,
  MenuManager,
  KeyboardManager,
} from "./../ui/index.js";

import { CloseCandidatesManager } from "./closeCandidatesManager.js";
import { HighlightManager } from "./highlightManager.js";

import { ReticleManager } from "./reticleManager.js";

export type CloseSniperLiteOptions = {
  onDestroy?: () => void;
};
export class CloseSniperLite {
  private readonly uiHost;
  private readonly mm: MenuManager;
  private readonly rm: ReticleManager; // rmの処理はすべてccmのハンドラ内で行うようにする
  private readonly hm: HighlightManager;
  private readonly ccm: CloseCandidatesManager;
  private readonly km: KeyboardManager;
  private firedElems: WeakSet<Element> = new WeakSet();
  private readonly onDestroy: () => void;

  // 二重終了防止フラグ
  private destroyed = false;

  constructor({ onDestroy }: CloseSniperLiteOptions = {}) {
    this.onDestroy = onDestroy ?? (() => {});
    this.uiHost = createUiHost();
    this.rm = new ReticleManager();
    this.hm = new HighlightManager();
    this.ccm = new CloseCandidatesManager({
      refreshOnInit: false,
      // 以下のハンドラはアロー関数でないとthisの対象がCloseSniperにならないので注意
      onAfterRefresh: (candidates) => this.hm.highlight(candidates),
      onClearCandidates: (candidates) => {
        this.hm.clearHighlight(candidates);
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

    this.readyAndAim();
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
    popToast({
      root: this.uiHost.root,
      msg: "候補が見つかりませんでした",
    });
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
  }
  private fire() {
    const candidates = this.ccm.focusedCandidate;
    if (candidates) {
      fire(candidates.elem);
      this.firedElems.add(candidates.elem);
    }
    if (this.ccm.refreshCandidates((c) => this.firedElems.has(c.elem)) > 0)
      return;

    this.standDown();
    popToast({
      root: this.uiHost.root,
      msg: "すべての候補に痛撃を与えました",
    });
  }

  destroy() {
    if (this.destroyed) return;
    this.destroyed = true;
    this.mm.destroy();
    this.rm.clear();
    this.ccm.clearCandidates();
    this.km.destroy();
    this.hm.destroy();
    this.uiHost.destroy();
    this.onDestroy();
  }
}
