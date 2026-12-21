import { fire } from "./../core/index.js";

import {
  createUiHost,
  popToast,
  createControler,
  type Controler,
} from "./../ui/index.js";

import candidateCss from "./candidate-marker.css";
import { CloseCandidatesManager } from "./closeCandidatesManager.js";
import { KeyboardManager } from "./keyboardManager.js";
import { ReticleManager } from "./reticleManager.js";

export class CloseSniperLite {
  private uiHost;
  private ctrl: Controler;
  private rm: ReticleManager; // rmの処理はすべてccmのハンドラ内で行うようにする
  private ccm: CloseCandidatesManager;
  private km: KeyboardManager;
  private firedElems: WeakSet<Element> = new WeakSet();

  constructor() {
    this.injectStyles();
    this.uiHost = createUiHost();
    this.rm = new ReticleManager();
    this.ccm = new CloseCandidatesManager({
      refreshOnInit: false,
      // 以下のハンドラはアロー関数でないとthisの対象がCloseSniperにならないので注意
      onAfterRefresh: (candidates) => {
        candidates.forEach((c) => {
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
      isActivateKeyCombo: (e) => e.altKey && e.shiftKey && e.code === "KeyX", // Alt+Shift+X
      beforeActivate: async () => {
        await this.ctrl.tryOpen();
        const canActivate = this.ctrl.isOpen();
        if (canActivate) {
          popToast({
            root: this.uiHost.root,
            msg: "キーボードモードを起動しました。",
          });
        }
        return canActivate;
      },
      onDeactivate: () => this.ctrl.close(),
      keyMap: {
        ArrowRight: () => this.nextCandidate(),
        ArrowLeft: () => this.prevCandidate(),
        Enter: () => this.fire(),
        Space: () => this.fire(),
      },
    });

    this.ctrl = createControler({
      root: this.uiHost.root,
      beforeOpen: () => this.searchCandidates(),
      onClose: () => this.ccm.clearCandidates(),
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

    popToast({
      root: this.uiHost.root,
      msg: "悪質な広告に対して強烈な不満と断固たる反対を表明",
    });
  }

  private injectStyles() {
    const style = document.createElement("style");
    style.textContent = candidateCss;
    document.head.appendChild(style);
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
    } else {
      popToast({
        root: this.uiHost.root,
        msg: "候補が見つかりませんでした",
      });
      return false;
    }
  }

  private nextCandidate(): void {
    this.ccm.setFocusToNextCandidate();
  }

  private prevCandidate(): void {
    this.ccm.setFocusToPrevCandidate();
  }

  private fire() {
    const c = this.ccm.focusedCandidate;
    if (c) {
      fire(c.elem);
      this.firedElems.add(c.elem);
    }
    const cNum = this.ccm.refreshCandidates((c) => this.firedElems.has(c.elem));
    if (cNum === 0) {
      this.ctrl?.close();
      popToast({
        root: this.uiHost.root,
        msg: "すべての候補に痛撃を与えました",
      });
    }
  }

  destroy() {
    this.ctrl.destroy();
    this.rm.clear();
    this.ccm.clearCandidates();
    this.km.destroy();
    this.uiHost.destroy();
  }
}
