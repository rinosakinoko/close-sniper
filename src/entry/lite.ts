import { LocalCandidateProvider } from "../app/CandidatesProvider/local.js";
import { CloseSniper } from "../app/CloseSniper.js";

declare global {
  interface Window {
    __closeSniperLite?: CloseSniper;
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
  window[KEY] = new CloseSniper({
    provider: new LocalCandidateProvider(),
    onDestroy,
    autoStart: true,
  });
}
