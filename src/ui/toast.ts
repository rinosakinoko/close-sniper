import { createSvgIcon, RETICLE } from "./svg.js";
import toastCss from "./toast.css";

export type ToastOptions = {
  root: ShadowRoot;
  msg: string;
  durationMs?: number;
};

const TOAST_CLASS_NAME = "toast";
export function popToast(opt: ToastOptions) {
  const style = document.createElement("style");
  style.textContent = toastCss;
  opt.root.appendChild(style);

  const toast = document.createElement("div");
  toast.classList.add(TOAST_CLASS_NAME);
  toast.textContent = opt.msg;

  const logo = document.createElement("span");
  logo.classList.add("logo-on-toast");
  logo.append(createSvgIcon(RETICLE));

  // 既存のトーストを消す
  opt.root.querySelectorAll(".toast").forEach((el) => el.remove());
  toast.appendChild(logo);
  opt.root.appendChild(toast);

  setTimeout(() => {
    toast.remove();
    style.remove();
  }, opt.durationMs ?? 3000);
}
