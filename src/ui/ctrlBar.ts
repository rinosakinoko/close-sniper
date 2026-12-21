import ctrlBarCss from "./ctrlBar.css";

export type CtrlBarOptions = {
  root: ShadowRoot;
  onFire: () => void;
  onCancel: () => void;
  onNext: () => void;
  onPrev: () => void;
};

export type CtrlBar = {
  setVisible(visible: boolean): void;
  destroy(): void;
};

const CNS = {
  bar: "ctrl-bar",
  fireBtn: "fire-btn",
  cancelBtn: "cancel-btn",
  nextBtn: "next-btn",
  prevBtn: "prev-btn",
} as const;

export function createCtrlBar(opts: CtrlBarOptions): CtrlBar {
  const style = document.createElement("style");
  {
    style.textContent = ctrlBarCss;
    opts.root.appendChild(style);
  }

  const bar = document.createElement("div");
  {
    bar.className = CNS.bar;

    {
      const cancelBtn = document.createElement("button");
      cancelBtn.type = "button";
      cancelBtn.className = CNS.cancelBtn;
      cancelBtn.textContent = "X";
      cancelBtn.addEventListener("click", () => {
        opts.onCancel();
      });
      bar.appendChild(cancelBtn);
    }
    {
      const prevBtn = document.createElement("button");
      prevBtn.type = "button";
      prevBtn.className = CNS.prevBtn;
      prevBtn.textContent = "<";
      prevBtn.addEventListener("click", () => {
        opts.onPrev();
      });
      bar.appendChild(prevBtn);
    }
    {
      const fireBtn = document.createElement("button");
      fireBtn.type = "button";
      fireBtn.className = CNS.fireBtn;
      fireBtn.textContent = "Fire";
      fireBtn.addEventListener("click", () => {
        opts.onFire();
      });
      bar.appendChild(fireBtn);
    }
    {
      const nextBtn = document.createElement("button");
      nextBtn.type = "button";
      nextBtn.className = CNS.nextBtn;
      nextBtn.textContent = ">";
      nextBtn.addEventListener("click", () => {
        opts.onNext();
      });
      bar.appendChild(nextBtn);
    }

    opts.root.appendChild(bar);
  }

  return {
    setVisible(visible) {
      bar.hidden = !visible;
    },
    destroy() {
      bar.remove();
    },
  };
}
