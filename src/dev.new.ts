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

type Session =
  | {
      kind: "standby";
    }
  | {
      kind: "active";
      candidates: CloseCandidate[];
      candidateIndex: number;
      reticle: Reticle;
    };

class CloseSniper {
  uiHost;
  floatingButton;
  ctrlBar: CtrlBar | null = null;
  session: Session = { kind: "standby" };

  constructor() {
    this.uiHost = createUiHost();

    this.floatingButton = createFloatingButton({
      root: this.uiHost.root,
      onTap: () => {
        if (this.session.kind === "active") {
          this.session.reticle.destroy();
          this.session = { kind: "standby" };
        }
        if (this.session.kind === "standby") {
          const candidates = findCloseCandidatesDeep();
          if (candidates.length === 0) {
            popToast({
              root: this.uiHost.root,
              msg: "消すボタンが見つかりませんでした",
            });
            return;
          }
        }
      },
    });
  }
}

new CloseSniper();
