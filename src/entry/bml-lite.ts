import { CloseSniperLite } from "../app/closeSniperLite.js";

declare global {
  interface Window {
    __closeSniperLite?: CloseSniperLite;
  }
}

const instance = window.__closeSniperLite;

if (instance) {
  instance.destroy();
  delete window.__closeSniperLite;
} else {
  window.__closeSniperLite = new CloseSniperLite();
}
