export type ScoreRule = {
  score: number;
  reason: string;
  isKeyRule?: boolean;
  condition: (ctx: ElemContext) => boolean;
};
export type Candidate = {
  elem: Element;
  score: number;
  reasons: string[];
  hasKeyRule: boolean;
};
export type PositionedCandidate = Candidate & {
  offsetLeft: number;
  offsetTop: number;
};
export type ElemContext = {
  elem: Element;
  cs: CSSStyleDeclaration;
  rect: DOMRect;
  labels: string[];
  text: string;
  beforeText: string;
  afterText: string;
  clickable: boolean;
  id: string;
  classList: string[];
  dataAttributes: string[];
  fixedCache: WeakMap<Element, boolean>;
};
