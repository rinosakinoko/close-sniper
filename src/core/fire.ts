export function fire(elem: Element): boolean {
  const win = elem.ownerDocument.defaultView;
  if (!win) return false;

  const rect = elem.getBoundingClientRect();
  if (rect.width === 0 || rect.height === 0) return false; // 非表示・未配置

  const x = rect.left + rect.width / 2;
  const y = rect.top + rect.height / 2;

  // 要素が属するウィンドウのコンストラクタを使う（iframe対策）
  const W = win as typeof window;
  const P = W.PointerEvent as typeof PointerEvent | undefined; // 古いSafari対策
  const M = W.MouseEvent;

  const base: MouseEventInit = {
    bubbles: true, // 親へ伝播するようにする
    cancelable: true, // preventDefault()できるようにする
    composed: true, // Shadow DOMの外側まで伝播する
    view: win,
    clientX: x, // ビューポートの座標
    clientY: y,
    screenX: x + win.screenX, // だいたいのモニターの位置
    screenY: y + win.screenY,
    button: 0, // 左ボタン
  };
  const ptr: PointerEventInit = {
    ...base,
    pointerId: 1,
    pointerType: "mouse",
    isPrimary: true,
    width: 1,
    height: 1,
  };

  return click({
    target: elem,
    pointerEventDispatcher: (t, c) =>
      P ? elem.dispatchEvent(new P(t, { ...ptr, ...c })) : true,
    mouseEventDispatcher: (t, c) =>
      elem.dispatchEvent(new M(t, { ...base, ...c })),
    isPointerEventSupported: !!P,
  });
}

type clickOpts = {
  target: Element;
  pointerEventDispatcher: (
    type: string,
    customOpts: PointerEventInit,
  ) => boolean;
  mouseEventDispatcher: (type: string, customOpts: MouseEventInit) => boolean;
  isPointerEventSupported: boolean;
};
function click({
  target: elem,
  pointerEventDispatcher: p,
  mouseEventDispatcher: m,
  isPointerEventSupported: P,
}: clickOpts): boolean {
  // ホバー
  p("pointerover", { buttons: 0 });
  m("mouseover", { buttons: 0 });
  p("pointermove", { button: -1, buttons: 0 }); // move中のbuttonは-1（変化なし）
  m("mousemove", { buttons: 0 });

  // 押す
  const pointerDownOk = p("pointerdown", { buttons: 1, pressure: 0.5 });
  // pointerdownがpreventDefaultされたら互換mouseイベントは出ない
  const mouseDownOk = pointerDownOk
    ? m("mousedown", { buttons: 1, detail: 1 })
    : true;

  // mousedownがpreventDefaultされたらフォーカスは移らない
  if (pointerDownOk && mouseDownOk && "focus" in elem) {
    (elem as HTMLElement | SVGElement).focus({ preventScroll: true });
  }

  // 離す
  p("pointerup", { buttons: 0, pressure: 0 });
  if (pointerDownOk) m("mouseup", { buttons: 0, detail: 1 });

  // clickは今の仕様ではPointerEvent
  const clickInit = { buttons: 0, detail: 1 };
  return P ? p("click", clickInit) : m("click", clickInit);
}
