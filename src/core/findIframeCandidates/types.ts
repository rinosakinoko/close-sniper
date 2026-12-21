export type Candidate = {
  iframe: HTMLIFrameElement;
  isFloating: boolean;
  score: number;
  reasons: string[];
};
export type ScoreRule = {
  score: number;
  reason: string;
  isKeyRule?: boolean;
  isNGRule?: boolean;
  condition: (ctx: IframeContext) => boolean;
};

export type IframeContext = {
  frame: HTMLIFrameElement;
  rect: DOMRect;
  host: string; // srcのホスト（なければ ""）
  crossOrigin: boolean;
  labels: string[]; // title, aria-label, name
  id: string;
  classList: string[];
  dataAttrNames: string[];
  ancestorIdClassList: string[]; // 3〜4階層上までの class/id を分割しもの
  fixedCache: WeakMap<Element, boolean>;
  isFloating: boolean; // iframeが浮いているかどうか(レイアウトによって消し方を変えるため)
};
