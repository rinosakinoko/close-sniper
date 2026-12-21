import {
  debugFindCloseCandidatesDeep,
  findCloseCandidatesDeep,
} from "./findCloseCandidates/index.js";
import { findIframeCandidates } from "./findIframeCandidates/index.js";
import type { CloseCandidate } from "./findCloseCandidates/index.js";
import { fire } from "./fire.js";

export {
  findCloseCandidatesDeep,
  findIframeCandidates,
  fire,
  debugFindCloseCandidatesDeep,
};
export type { CloseCandidate };
