/**
 * @license MIT
 * Copyright (c) 2026 rinosakinoko
 */

import { CloseSniperLite } from "../app/closeSniperLite.js";

declare global {
  interface Window {
    __closeSniperQuick?: CloseSniperLite;
  }
}
const KEY = "__closeSniperQuick";
const instance = window[KEY];

const onDestroy = () => {
  delete window[KEY];
};

if (instance) {
  instance.destroy();
} else {
  window[KEY] = new CloseSniperLite({ onDestroy, mode: "quick" });
  window[KEY].start();
}
