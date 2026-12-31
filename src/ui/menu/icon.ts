import { addStyles } from "../index.js";
import { createSvgIcon, RETICLE } from "../svg.js";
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
  onDragEnd?: (pos: Ratio) => void; // ドラッグが終わったとき（位置の保存に使う）
  onResize?: () => void; // 画面サイズが変わったとき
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
  private readonly cleanAdjust: () => void;
  private readonly removeStyles: () => void;
  private readonly iconBtn: HTMLButtonElement;
  private ratio: Ratio = { x: 1, y: 0.75 };
  private moveTarget: { left: number; top: number } = { left: 0, top: 0 };
  private readonly opts: MenuIconOptions;
  private start: { px: number; py: number; left: number; top: number } | null =
    null;
  private dragging = false;
  private justDragged = false;

  constructor(opts: MenuIconOptions) {
    this.opts = opts;

    const btn = document.createElement("button");
    {
      btn.type = "button";
      btn.className = CNS.button;
      btn.style.setProperty("--menu-icon-size", `${MENU_ICON_SIZE}px`);
      btn.tabIndex = -1; // Tabでは止まらないようにする
      btn.addEventListener("mousedown", (e) => e.preventDefault()); // クリック時にフォーカスが当たらないようにする
      btn.addEventListener("touchstart", () => {}, { passive: true }); // iOS Safariで:activeが効かない問題の対策 リスナーがないと:activeが効かないことがある。なんだとこのやろー
      btn.setAttribute("aria-keyshortcuts", "Alt+Shift+X"); // todo: ショートカットを差し替えた場合にこれも変わるように実装してね

      btn.append(createSvgIcon(RETICLE));
    }

    this.removeStyles = addStyles(this.opts.root, iconCss);
    this.iconBtn = btn;
    this.opts.root.append(btn);
    if (this.opts.initial) this.ratio = this.opts.initial;
    this.placeFromRatio();
    this.setDndBehavior();
    this.cleanAdjust = this.setAdjustOnResize();
  }

  setVisible(visible: boolean) {
    this.iconBtn.hidden = !visible;
  }
  destroy() {
    this.cleanAdjust();
    this.removeStyles();
    this.iconBtn.remove();
  }

  private range() {
    return {
      maxX: window.innerWidth - MENU_ICON_SIZE - MENU_MARGIN,
      maxY: window.innerHeight - MENU_ICON_SIZE - MENU_MARGIN,
    };
  }
  private placeFromPx(left: number, top: number) {
    const { maxX, maxY } = this.range();
    this.moveTarget = {
      left: clamp(left, MENU_MARGIN, maxX),
      top: clamp(top, MENU_MARGIN, maxY),
    };
    this.iconBtn.style.left = `${this.moveTarget.left}px`;
    this.iconBtn.style.top = `${this.moveTarget.top}px`;
  }

  setOpen(open: boolean) {
    this.iconBtn.setAttribute("aria-expanded", String(open));
    this.iconBtn.setAttribute(
      "aria-label",
      open ? "CloseSniperを終了する" : "広告の閉じるボタンを探す",
    );
  }

  getCenter() {
    return {
      x: this.moveTarget.left + MENU_ICON_SIZE / 2,
      y: this.moveTarget.top + MENU_ICON_SIZE / 2,
    };
  }

  /** 割合からpxを算出して位置を変更 */
  private placeFromRatio() {
    const { maxX, maxY } = this.range();
    this.placeFromPx(
      MENU_MARGIN + this.ratio.x * (maxX - MENU_MARGIN),
      MENU_MARGIN + this.ratio.y * (maxY - MENU_MARGIN),
    );
  }

  private setDndBehavior() {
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
      this.justDragged = false;
      this.iconBtn.setPointerCapture(e.pointerId); // 指がボタンの外に出ても追い続ける
      this.start = {
        px: e.clientX,
        py: e.clientY,
        left: this.moveTarget.left,
        top: this.moveTarget.top,
      };
      this.dragging = false;
    };

    const onPointerMove = (e: PointerEvent) => {
      if (!this.start) return;
      const dx = e.clientX - this.start.px;
      const dy = e.clientY - this.start.py;

      // ドラッグ開始の処理（最初の1回だけ）
      if (!this.dragging) {
        // hypot は二乗和の平方根。要は指の移動距離
        if (Math.hypot(dx, dy) < DRAG_THRESHOLD) return;
        this.dragging = true;
        this.iconBtn.classList.add(CNS.dragging);
        this.opts.onDragStart?.();
      }

      // 位置の更新（動くたびに毎回）
      this.placeFromPx(this.start.left + dx, this.start.top + dy);
    };

    const endDrag = (e: PointerEvent) => {
      if (!this.start) return;
      if (this.iconBtn.hasPointerCapture(e.pointerId))
        this.iconBtn.releasePointerCapture(e.pointerId);
      this.start = null;
      if (!this.dragging) return;

      this.dragging = false;
      this.justDragged = true; // この直後に来る click をタップ扱いしない
      this.iconBtn.classList.remove(CNS.dragging);

      {
        // 近い方の左右の端に吸い付かせる
        const { maxX, maxY } = this.range();
        const { left, top } = this.moveTarget;
        const toLeft = left + MENU_ICON_SIZE / 2 < window.innerWidth / 2;
        this.iconBtn.classList.add(CNS.snapping);
        this.placeFromPx(toLeft ? MENU_MARGIN : maxX, top);
        setTimeout(() => this.iconBtn.classList.remove(CNS.snapping), 200);
        this.ratio = {
          x: toLeft ? 0 : 1,
          y:
            maxY > MENU_MARGIN ? (top - MENU_MARGIN) / (maxY - MENU_MARGIN) : 0,
          // 画面の縦幅が狭すぎる場合は、上端に吸い付かせる
        };
      }

      this.opts.onDragEnd?.(this.ratio);
    };

    this.iconBtn.addEventListener("pointerdown", onPointerDown);
    this.iconBtn.addEventListener("pointermove", onPointerMove);
    this.iconBtn.addEventListener("pointerup", endDrag);
    this.iconBtn.addEventListener("pointercancel", endDrag);

    // タップの判定は click で行う（キーボードの Enter / Space でも押せるように）
    this.iconBtn.addEventListener("click", (e) => {
      e.stopPropagation(); // ページ側の「外側クリックで閉じる」などに反応させない
      if (this.dragging) return; // ドラッグ中はタップ扱いしない
      if (this.justDragged) {
        this.justDragged = false;
        return;
      }
      this.opts.onTap();
    });
  }

  /**
   * 画面の変化への対応を設定する
   * @returns イベントリスナー解除用の関数
   *
   */
  private setAdjustOnResize() {
    const onResize = () => {
      this.placeFromRatio();
      this.opts.onResize?.();
    };
    const onFullscreen = () => {
      this.iconBtn.hidden = !!document.fullscreenElement; // 動画の全画面中は隠す
    };
    window.addEventListener("resize", onResize);
    document.addEventListener("fullscreenchange", onFullscreen);

    return () => {
      window.removeEventListener("resize", onResize);
      document.removeEventListener("fullscreenchange", onFullscreen);
    };
  }
}
