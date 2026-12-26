import {
  findCloseCandidatesDeep,
  type PositionedCandidate,
} from "./findCloseCandidates/index.js";
import { fire } from "./fire.js";

export { fire, findCloseCandidatesDeep };
export type { PositionedCandidate as CloseCandidate };
