import { fire } from "./../core/index.js";

import {
  createUiHost,
  popToast,
  createControler,
  type Controler,
} from "./../ui/index.js";

import candidateCss from "./candidate-marker.css";
import { CloseCandidatesManager } from "./closeCandidatesManager.js";
import { ReticleManager } from "./reticleManager.js";

export class CloseSniperLite {
  private uiHost;
  private ctrl: Controler;
  private rm: ReticleManager; // rmの処理はすべてccmのハンドラ内で行うようにする
  private ccm: CloseCandidatesManager;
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

    this.ctrl = createControler({
      root: this.uiHost.root,
      beforeOpen: () => {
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
      },
      onClose: () => {
        this.ccm.clearCandidates();
      },
      actions: [
        {
          text: "prev",
          className: "action-btn-prev",
          onClick: () => {
            this.ccm.setFocusToPrevCandidate();
          },
        },
        {
          text: "FIRE!",
          className: "action-btn-fire",
          onClick: () => {
            const c = this.ccm.focusedCandidate;
            if (c) {
              fire(c.elem);
              this.firedElems.add(c.elem);
            }
            const cNum = this.ccm.refreshCandidates((c) =>
              this.firedElems.has(c.elem),
            );
            if (cNum === 0) {
              this.ctrl?.close();
              popToast({
                root: this.uiHost.root,
                msg: "すべての候補に痛撃を与えました",
              });
            }
          },
        },
        {
          text: "next",
          className: "action-btn-next",
          onClick: () => {
            this.ccm.setFocusToNextCandidate();
          },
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

  destroy() {
    this.ctrl.destroy();
    this.rm.clear();
    this.ccm.clearCandidates();
    this.uiHost.destroy();
  }
}
