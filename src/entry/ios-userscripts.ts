import { FrameAgent } from "../app/CandidatesProvider/FrameAgent.js";
import { RemoteCandidateProvider } from "../app/CandidatesProvider/remote.js";
import { CloseSniper } from "../app/CloseSniper.js";
import { FrameChildrenLink, FrameParentLink } from "../transport/index.js";
import { LocalLink } from "../transport/localLink.js";

declare global {
  interface Window {
    __closeSniper?: CloseSniper;
    __closeSniperAgent?: FrameAgent;
  }
}
const MAIN_KEY = "__closeSniper";
const AGENT_KEY = "__closeSniperAgent";

const isTop = window === window.top;
const children = new FrameChildrenLink(window);

const onDestroy = () => {
  delete window[MAIN_KEY];
  delete window[AGENT_KEY];
};

if (isTop) {
  const link = new LocalLink();
  window[AGENT_KEY] = new FrameAgent(link.agentSide, children);
  const provider = new RemoteCandidateProvider({ agent: link.controllerSide });
  window[MAIN_KEY] = new CloseSniper({
    provider,
    onDestroy,
    autoStart: false,
  });
} else {
  window[AGENT_KEY] = new FrameAgent(new FrameParentLink(window), children);
}
