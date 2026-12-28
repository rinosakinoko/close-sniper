import type { FrameAgent } from "../app/CandidatesProvider/FrameAgent.js";
import { RemoteCandidateProvider } from "../app/CandidatesProvider/remote.js";
import { CloseSniper } from "../app/CloseSniper.js";

declare global {
  interface Window {
    __closeSniper?: CloseSniper;
    __closeSniperAgent?: FrameAgent;
  }
}
const MAIN_KEY = "__closeSniper";
const AGENT_KEY = "__closeSniperAgent";
const instance = window[MAIN_KEY];
const agent = window[AGENT_KEY];

const onDestroy = () => {
  delete window[AGENT_KEY];
  delete window[MAIN_KEY];
};

if (instance) {
  instance.destroy();
} else {
  window[MAIN_KEY] = new CloseSniper({
    provider: new RemoteCandidateProvider({}),
    onDestroy,
  });
}
