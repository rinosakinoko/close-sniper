import { CloseSniperQuick } from "../app/closeSniperQuick.js";

declare global {
  interface Window {
    __closeSniperQuick?: CloseSniperQuick;
  }
}

const instance = window.__closeSniperQuick;

if (instance) {
  instance.destroy();
  delete window.__closeSniperQuick;
} else {
  window.__closeSniperQuick = new CloseSniperQuick();
}
