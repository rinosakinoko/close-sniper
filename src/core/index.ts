import {
  findCloseCandidatesDeep,
  type PositionedCandidate,
} from "./findCloseCandidates/index.js";
import { fire, releaseFocusFromIframe } from "./fire.js";

export { fire, findCloseCandidatesDeep, releaseFocusFromIframe };
export type { PositionedCandidate as CloseCandidate };
