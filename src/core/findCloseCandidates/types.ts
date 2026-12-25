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
  frameOffset: () => { x: number; y: number } | null;
};
export type WindowFrame = Window & typeof globalThis;
/**
 *
 * @win この要素が属するウィンドウ。iframe 内の要素の場合はその iframe の window
 */
export type ElemContext = {
  win: WindowFrame;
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
