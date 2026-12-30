import reticleCss from "./reticle.css";
import { createSvgIcon, RETICLE } from "./svg.js";
import { addStyles } from "./utils.js";

export type ReticleOptions = {
  root: ShadowRoot;
  xPx: number;
  yPx: number;
};

export type Reticle = {
  setVisible(visible: boolean): void;
  updatePositionFromPx(xPx: number, yPx: number): void;
  destroy(): void;
};

export function createReticle(opts: ReticleOptions): Reticle {
  const removeStyles = addStyles(opts.root, reticleCss);
  const reticle = document.createElement("div");
  reticle.className = "reticle";
  reticle.style.left = `${opts.xPx}px`;
  reticle.style.top = `${opts.yPx}px`;
  reticle.append(createSvgIcon(RETICLE));
  opts.root.appendChild(reticle);

  return {
    setVisible(visible) {
      reticle.hidden = !visible;
    },
    updatePositionFromPx(x, y) {
      reticle.style.left = `${x}px`;
      reticle.style.top = `${y}px`;
    },
    destroy() {
      reticle.remove();
      removeStyles();
    },
  };
}
