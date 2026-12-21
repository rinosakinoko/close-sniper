import {
  findCloseCandidatesDeep,
  fire,
  type CloseCandidate,
} from "./core/index.js";
import type { CtrlBar } from "./ui/ctrlBar.js";
import type { UiHost } from "./ui/host.js";

import {
  createUiHost,
  createReticle,
  createCtrlBar,
  createFloatingButton,
  popToast,
} from "./ui/index.js";
import type { Reticle } from "./ui/reticle.js";

class CloseSniper {
  uiHost;
  floatingButton;
  ctrlBar: CtrlBar | null = null;
  candidates: CloseCandidate[] | null = null;
  candidateIndex = 0;
  reticle: Reticle | null = null;

  constructor() {
    this.uiHost = createUiHost();

    this.floatingButton = createFloatingButton({
      root: this.uiHost.root,
      onTap: () => {
        const c = findCloseCandidatesDeep();
        if (c.length === 0) {
          popToast({
            root: this.uiHost.root,
            msg: "消すボタンが見つかりませんでした",
          });
          return;
        }
        this.candidates = c;
        this.candidateIndex = 0;
        const rect = this.candidates[0]?.elem.getBoundingClientRect();
        if (rect) {
          this.reticle = createReticle({
            root: this.uiHost.root,
            xPx: rect.x + rect.width / 2,
            yPx: rect.y + rect.height / 2,
          });
        }
        this.candidates.forEach((c) => {
          const style = (c.elem as HTMLElement).style;
          style.border = `8px solid ${"#ffd000"}`;
          style.outline = `3px solid black`;
          style.borderRadius = "4px";
        });
        this.floatingButton.setVisible(false);
        this.ctrlBar = createCtrlBar({
          root: this.uiHost.root,
          onFire: () => {
            if (!this.candidates) return;
            const candidate = this.candidates[this.candidateIndex];
            if (!candidate) return;
            fire(candidate.elem);
            this.floatingButton.setVisible(true);
            this.ctrlBar?.destroy();
            this.ctrlBar = null;
            this.reticle?.destroy();
            this.reticle = null;
          },
          onCancel: () => {
            this.floatingButton.setVisible(true);
            this.ctrlBar?.destroy();
            this.ctrlBar = null;
            this.reticle?.destroy();
            this.reticle = null;
          },
          onNext: () => {
            this.reticle?.destroy();
            this.reticle = null;
            if (!this.candidates) return;
            this.candidates.length - 1 <= this.candidateIndex
              ? (this.candidateIndex = 0)
              : this.candidateIndex++;

            const rect =
              this.candidates[
                this.candidateIndex
              ]?.elem.getBoundingClientRect();
            if (rect) {
              this.reticle = createReticle({
                root: this.uiHost.root,
                xPx: rect.x + rect.width / 2,
                yPx: rect.y + rect.height / 2,
              });
            }
          },
          onPrev: () => {
            this.reticle?.destroy();
            this.reticle = null;
            if (!this.candidates) return;
            this.candidateIndex <= 0
              ? (this.candidateIndex = this.candidates.length - 1)
              : this.candidateIndex--;
            const rect =
              this.candidates[
                this.candidateIndex
              ]?.elem.getBoundingClientRect();
            if (rect) {
              this.reticle = createReticle({
                root: this.uiHost.root,
                xPx: rect.x + rect.width / 2,
                yPx: rect.y + rect.height / 2,
              });
            }
          },
        });
      },
    });
  }
}

new CloseSniper();
