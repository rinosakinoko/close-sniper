import { RETICLE_ICON } from "./common.js";
import floatCss from "./floating.css";

/** 画面内での位置を 0〜1 の割合で表す（画面の向きが変わっても位置を保てる） */
export type Ratio = { x: number; y: number };

export type FloatingButtonOptions = {
  root: ShadowRoot;
  initial?: Ratio; // 保存しておいた位置（なければ右下寄り）
  onTap: () => void; // タップされたとき
  onMoveEnd?: (pos: Ratio) => void; // ドラッグが終わったとき（位置の保存に使う）
};

export type FloatingButton = {
  setVisible(visible: boolean): void;
  destroy(): void;
};

const SIZE = 48; // ボタンの直径(px)。指で押しやすい最小サイズ
const MARGIN = 8; // 画面端からの余白(px)
const DRAG_THRESHOLD = 6; // これ以上動いたら「タップ」ではなく「ドラッグ」とみなす(px)

// ClassNameSのつもり
const CNS = {
  button: "fab",
  dragging: "dragging",
  snapping: "snapping",
} as const;

const clamp = (v: number, min: number, max: number) =>
  Math.min(Math.max(v, min), max);

export function createFloatingButton(
  opts: FloatingButtonOptions,
): FloatingButton {
  const style = document.createElement("style");
  {
    style.textContent = floatCss;
  }

  const btn = document.createElement("button");
  {
    btn.type = "button";
    btn.className = CNS.button;
    btn.style.setProperty("--fab-size", `${SIZE}px`);
    btn.setAttribute("aria-label", "広告の閉じるボタンを探す");
    btn.innerHTML = RETICLE_ICON;
  }

  opts.root.append(style, btn);

  const position = initPosition(btn, opts.initial);
  setDndBehavior(btn, position, opts.onTap, (pos) => {
    position.ratio = pos;
    opts.onMoveEnd?.(pos);
  });

  const cleanAdjust = setAdjustOnResize(btn, position);

  return {
    setVisible(visible) {
      btn.hidden = !visible;
    },
    destroy() {
      cleanAdjust();
      style.remove();
      btn.remove();
    },
  };
}

function initPosition(
  btn: HTMLElement,
  initRatio?: Ratio,
): {
  ratioFromPx: () => Ratio;
  placeFromRatio: () => void;
  setPx: (left: number, top: number) => void;
  range: () => {
    maxX: number;
    maxY: number;
  };
  ratio: Ratio;
} {
  let ratio: Ratio = initRatio ?? { x: 1, y: 0.75 };

  const range = () => ({
    maxX: window.innerWidth - SIZE - MARGIN,
    maxY: window.innerHeight - SIZE - MARGIN,
  });

  /** pxを指定して位置を変更
   * 画面外に出ないように制限付き
   * */
  const setPx = (left: number, top: number) => {
    const { maxX, maxY } = range();
    btn.style.left = `${clamp(left, MARGIN, maxX)}px`;
    btn.style.top = `${clamp(top, MARGIN, maxY)}px`;
  };

  /** 割合からpxを算出して位置を変更 */
  const placeFromRatio = () => {
    const { maxX, maxY } = range();
    setPx(
      MARGIN + ratio.x * (maxX - MARGIN),
      MARGIN + ratio.y * (maxY - MARGIN),
    );
  };

  /** 今のpx位置から割合を算出 */
  const ratioFromPx = (): Ratio => {
    const { maxX, maxY } = range();
    const r = btn.getBoundingClientRect();
    return {
      x: maxX > MARGIN ? (r.left - MARGIN) / (maxX - MARGIN) : 0,
      y: maxY > MARGIN ? (r.top - MARGIN) / (maxY - MARGIN) : 0,
    };
  };

  placeFromRatio();

  return {
    ratioFromPx,
    placeFromRatio,
    setPx,
    range,
    ratio,
  };
}

function setDndBehavior(
  btn: HTMLElement,
  position: ReturnType<typeof initPosition>,
  onTap: () => void,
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
  const pointerDownHandler = (e: PointerEvent) => {
    if (e.button !== 0) return; // 左クリック・1本指タップだけ
    btn.setPointerCapture(e.pointerId); // 指がボタンの外に出ても追い続ける
    const r = btn.getBoundingClientRect();
    start = { px: e.clientX, py: e.clientY, left: r.left, top: r.top };
    dragging = false;
  };

  const startDrag = (e: PointerEvent) => {
    if (!start) return;
    const dx = e.clientX - start.px;
    const dy = e.clientY - start.py;
    // hypot は二乗和の平方根。要は指の移動距離
    if (!dragging && Math.hypot(dx, dy) < DRAG_THRESHOLD) return;
    dragging = true;
    btn.classList.add(CNS.dragging);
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
      const toLeft = r.left + SIZE / 2 < window.innerWidth / 2;
      btn.classList.add(CNS.snapping);
      position.setPx(toLeft ? MARGIN : maxX, r.top);
      setTimeout(() => btn.classList.remove(CNS.snapping), 200);
      position.ratio = { ...position.ratioFromPx(), x: toLeft ? 0 : 1 };
    }

    onMoveEnd?.(position.ratio);
  };

  btn.addEventListener("pointerdown", pointerDownHandler);
  btn.addEventListener("pointermove", startDrag);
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
