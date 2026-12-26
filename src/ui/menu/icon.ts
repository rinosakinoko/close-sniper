import { RETICLE_ICON } from "./../common.js";
import { MENU_ICON_SIZE, MENU_MARGIN } from "./config.js";
import iconCss from "./icon.css";

/** 画面内での位置を 0〜1 の割合で表す（画面の向きが変わっても位置を保てる）
 * 絶対値ではなく、割合である点に注意！！割合だyo！！ね！！！
 */
export type Ratio = { x: number; y: number };

export type MenuIconOptions = {
  root: ShadowRoot;
  initial?: Ratio; // 保存しておいた位置（なければ右下寄り）
  onTap: () => void; // タップされたとき
  onDragStart?: () => void; // ドラッグが始まったとき
  onMoveEnd?: (pos: Ratio) => void; // ドラッグが終わったとき（位置の保存に使う）
};
const DRAG_THRESHOLD = 6; // これ以上動いたら「タップ」ではなく「ドラッグ」とみなす(px)

// ClassNameSのつもり
const CNS = {
  button: "menu-icon",
  dragging: "dragging",
  snapping: "snapping",
} as const;
const clamp = (v: number, min: number, max: number) =>
  Math.min(Math.max(v, min), max);
export class MenuIcon {
  private position: ReturnType<typeof initPosition>;
  private cleanAdjust: () => void;
  private style: HTMLStyleElement;
  private btn: HTMLButtonElement;
  constructor(opts: MenuIconOptions) {
    const style = document.createElement("style");
    {
      style.textContent = iconCss;
    }

    const btn = document.createElement("button");
    {
      btn.type = "button";
      btn.className = CNS.button;
      btn.style.setProperty("--menu-icon-size", `${MENU_ICON_SIZE}px`);
      btn.tabIndex = -1; // Tabでは止まらないようにする
      btn.addEventListener("mousedown", (e) => e.preventDefault()); // クリック時にフォーカスが当たらないようにする
      btn.setAttribute("aria-keyshortcuts", "Alt+Shift+X"); // todo: ショートカットを差し替えた場合にこれも変わるように実装してね
      btn.setAttribute("aria-label", "広告の閉じるボタンを探す");
      btn.innerHTML = RETICLE_ICON;
    }

    this.style = style;
    this.btn = btn;
    opts.root.append(style, btn);

    this.position = initPosition(btn, opts.initial);
    setDndBehavior(
      btn,
      this.position,
      opts.onTap,
      () => {
        opts.onDragStart?.();
      },
      (pos) => {
        this.position.ratio = pos;
        opts.onMoveEnd?.(pos);
      },
    );

    this.cleanAdjust = setAdjustOnResize(btn, this.position);
  }

  getCenter = () => this.position.getCenter();
  setVisible = (visible: boolean) => {
    this.btn.hidden = !visible;
  };
  destroy = () => {
    this.cleanAdjust();
    this.style.remove();
    this.btn.remove();
  };
}

function initPosition(
  btn: HTMLElement,
  initRatio?: Ratio,
): {
  ratioFromPx: () => Ratio;
  placeFromRatio: () => void;
  setPx: (left: number, top: number) => void;
  getCenter: () => { x: number; y: number };
  range: () => {
    maxX: number;
    maxY: number;
  };
  ratio: Ratio;
} {
  let ratio: Ratio = initRatio ?? { x: 1, y: 0.75 };

  const range = () => ({
    maxX: window.innerWidth - MENU_ICON_SIZE - MENU_MARGIN,
    maxY: window.innerHeight - MENU_ICON_SIZE - MENU_MARGIN,
  });

  let target = { left: 0, top: 0 };
  /** pxを指定して位置を変更
   * 画面外に出ないように制限付き
   * */
  const setPx = (left: number, top: number) => {
    const { maxX, maxY } = range();
    target = {
      left: clamp(left, MENU_MARGIN, maxX),
      top: clamp(top, MENU_MARGIN, maxY),
    };
    btn.style.left = `${target.left}px`;
    btn.style.top = `${target.top}px`;
  };
  const getCenter = () => ({
    x: target.left + MENU_ICON_SIZE / 2,
    y: target.top + MENU_ICON_SIZE / 2,
  });

  /** 割合からpxを算出して位置を変更 */
  const placeFromRatio = () => {
    const { maxX, maxY } = range();
    setPx(
      MENU_MARGIN + ratio.x * (maxX - MENU_MARGIN),
      MENU_MARGIN + ratio.y * (maxY - MENU_MARGIN),
    );
  };

  /** 今のpx位置から割合を算出 */
  const ratioFromPx = (): Ratio => {
    const { maxX, maxY } = range();
    const r = btn.getBoundingClientRect();
    return {
      x: maxX > MENU_MARGIN ? (r.left - MENU_MARGIN) / (maxX - MENU_MARGIN) : 0,
      y: maxY > MENU_MARGIN ? (r.top - MENU_MARGIN) / (maxY - MENU_MARGIN) : 0,
    };
  };

  placeFromRatio();

  return {
    ratioFromPx,
    placeFromRatio,
    getCenter,
    setPx,
    range,
    /* ここに `ratio`ってそのまま書くと、ratioプロパティにinitPositionのローカルのratioと同じ値を代入するって意味になるけど、あとからそれを更新するとローカルratioは書き換えられずに、プロパティの値だけ変わる。そのためget,setでローカル変数を書き換えるた必要がある。 */
    get ratio() {
      return ratio;
    },
    set ratio(v: Ratio) {
      ratio = v;
    },
  };
}

function setDndBehavior(
  btn: HTMLElement,
  position: ReturnType<typeof initPosition>,
  onTap: () => void,
  onMoveStart?: () => void,
  onMoveEnd?: (pos: Ratio) => void,
) {
  let start: { px: number; py: number; left: number; top: number } | null =
    null;
  let dragging = false;
  let justDragged = false;

  /*
  [PointerEvent.button](https://developer.mozilla.org/ja/docs/Web/API/Pointer_events#%E3%83%9C%E3%82%BF%E3%83%B3%E3%81%AE%E7%8A%B6%E6%85%8B%E3%81%AE%E5%88%A4%E6%96%AD)
    -1: 最後のイベント以降、ボタンが押されていない状態
    0: 左クリック/1本指タップ/ペンの先端
    1: ホイールクリック
    2: 右クリック/2本指タップ/ペンのサイドボタン
    3: ブラウザの戻るボタン/x1ボタン
    4: ブラウザの進むボタン/x2ボタン
    5: ペンの消しゴムボタン
  */
  const onPointerDown = (e: PointerEvent) => {
    if (e.button !== 0) return; // 左クリック・1本指タップだけ
    /*
    justDraggedはマウスでのドラッグ直後に生じるclick判定を無視するためのフラグ。
    マウスではドラッグ後にマウスを離すとclick判定になるが
    タッチではドラッグ後に指を離してもclick判定にならないことがある。
    そのため、ドラッグ後最初のタッチが無視されないようにここでjustDraggedをfalseにしておく。
    */
    justDragged = false;
    btn.setPointerCapture(e.pointerId); // 指がボタンの外に出ても追い続ける
    const r = btn.getBoundingClientRect();
    start = { px: e.clientX, py: e.clientY, left: r.left, top: r.top };
    dragging = false;
  };

  const onPointerMove = (e: PointerEvent) => {
    if (!start) return;
    const dx = e.clientX - start.px;
    const dy = e.clientY - start.py;

    // ドラッグ開始の処理（最初の1回だけ）
    if (!dragging) {
      // hypot は二乗和の平方根。要は指の移動距離
      if (Math.hypot(dx, dy) < DRAG_THRESHOLD) return;
      dragging = true;
      btn.classList.add(CNS.dragging);
      onMoveStart?.();
    }

    // 位置の更新（動くたびに毎回）
    position.setPx(start.left + dx, start.top + dy);
  };

  const endDrag = (e: PointerEvent) => {
    if (!start) return;
    if (btn.hasPointerCapture(e.pointerId))
      btn.releasePointerCapture(e.pointerId);
    start = null;
    if (!dragging) return;

    dragging = false;
    justDragged = true; // この直後に来る click をタップ扱いしない
    btn.classList.remove(CNS.dragging);

    {
      // 近い方の左右の端に吸い付かせる
      const { maxX } = position.range();
      const r = btn.getBoundingClientRect();
      const toLeft = r.left + MENU_ICON_SIZE / 2 < window.innerWidth / 2;
      btn.classList.add(CNS.snapping);
      position.setPx(toLeft ? MENU_MARGIN : maxX, r.top);
      setTimeout(() => btn.classList.remove(CNS.snapping), 200);
      position.ratio = { ...position.ratioFromPx(), x: toLeft ? 0 : 1 };
    }

    onMoveEnd?.(position.ratio);
  };

  btn.addEventListener("pointerdown", onPointerDown);
  btn.addEventListener("pointermove", onPointerMove);
  btn.addEventListener("pointerup", endDrag);
  btn.addEventListener("pointercancel", endDrag);

  // タップの判定は click で行う（キーボードの Enter / Space でも押せるように）
  btn.addEventListener("click", (e) => {
    e.stopPropagation(); // ページ側の「外側クリックで閉じる」などに反応させない
    if (dragging) return; // ドラッグ中はタップ扱いしない
    if (justDragged) {
      justDragged = false;
      return;
    }
    onTap();
  });
}

/**
 * 画面の変化への対応を設定する
 * @returns イベントリスナー解除用の関数
 *
 */
function setAdjustOnResize(
  btn: HTMLElement,
  position: ReturnType<typeof initPosition>,
) {
  const onResize = () => position.placeFromRatio();
  const onFullscreen = () => {
    btn.hidden = !!document.fullscreenElement; // 動画の全画面中は隠す
  };
  window.addEventListener("resize", onResize);
  document.addEventListener("fullscreenchange", onFullscreen);

  return () => {
    window.removeEventListener("resize", onResize);
    document.removeEventListener("fullscreenchange", onFullscreen);
  };
}
