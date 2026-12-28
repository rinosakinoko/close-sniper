import {
  findCloseCandidatesDeep,
  frameOffset,
  type PositionedCandidate,
} from "./findCloseCandidates/index.js";
import { fire, releaseFocusFromIframe } from "./fire.js";

export { fire, findCloseCandidatesDeep, releaseFocusFromIframe, frameOffset };
export type { PositionedCandidate as CloseCandidate };
