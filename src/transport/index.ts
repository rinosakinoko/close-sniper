import {
  type AgentId,
  type CandidateId,
  type CandidateInfo,
  type ClickFailureReason,
  type Command,
  type Downlink,
  type LinkPair,
  PROTOCOL_VERSION,
  type RectLike,
  type Report,
} from "./protocol.js";
import { createRandomId } from "./randomId.js";

export { createRandomId, PROTOCOL_VERSION };
export type {
  AgentId,
  CandidateId,
  CandidateInfo,
  ClickFailureReason,
  Command,
  Downlink,
  LinkPair,
  RectLike,
  Report,
};
