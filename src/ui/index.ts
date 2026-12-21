import { createControler } from "./controler/index.js";
import { createCtrlBar } from "./ctrlBar.js";
import { createFloatingButton } from "./floating.js";
import { createUiHost } from "./host.js";
import { createReticle } from "./reticle.js";
import { popToast } from "./toast.js";
import type { Controler } from "./controler/index.js";
export {
  createCtrlBar,
  createFloatingButton,
  createUiHost,
  createReticle,
  popToast,
  createControler,
};

export type { Controler };

export function uiDisplayTest() {
  const uiHost = createUiHost();
  const ctrl = createControler({
    root: uiHost.root,
    actions: [
      {
        text: "fire",
        className: "fire",
        onClick: () => alert("fire"),
      },
      {
        text: "next",
        className: "next",
        onClick: () => alert("next"),
      },
      {
        text: "prev",
        className: "prev",
        onClick: () => alert("prev"),
      },
    ],
  });

  const floatingButton = createFloatingButton({
    root: uiHost.root,
    onTap: () => alert("floating button tapped"),
  });
  const reticle = createReticle({ root: uiHost.root, xPx: 100, yPx: 100 });

  setTimeout(() => {
    ctrl.destroy();
    reticle.destroy();
    floatingButton.destroy();
    uiHost.destroy();
  }, 60 * 1000);
}
