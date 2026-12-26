import { CloseSniperLite } from "../app/CloseSniperLite.js";

declare global {
  interface Window {
    __closeSniperLite?: CloseSniperLite;
  }
}
const KEY = "__closeSniperLite";
const instance = window[KEY];

const onDestroy = () => {
  delete window[KEY];
};

if (instance) {
  instance.destroy();
} else {
  window[KEY] = new CloseSniperLite({ onDestroy });
}
