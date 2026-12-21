import { createReticle, type Reticle } from "./../ui/reticle.js";
import type { PositionedCandidate } from "./../core/findCloseCandidates/types.js";

export class ReticleManager {
  private reticle: Reticle | null = null;
  private rafId: number | null = null;
  private stopTracking: (() => void) | null = null;

  //** すでに存在する照準を破棄し、新しい照準を生成する */
  setTarget(c: PositionedCandidate, root: ShadowRoot) {
    this.clear();
    const pos = this.elemCenter(c);
    if (!pos) return;

    // iframeのoffsetも考慮するのを忘れずに
    this.reticle = createReticle({
      root,
      xPx: pos.x,
      yPx: pos.y,
    });
    this.startTracking(c);
  }

  clear() {
    this.stopTracking?.();
    this.stopTracking = null;
    this.reticle?.destroy();
    this.reticle = null;
  }

  /** 要素の中心を、トップのビューポート座標で返す（iframeの入れ子にも対応） */
  private elemCenter(c: PositionedCandidate): { x: number; y: number } | null {
    const elem = c.elem;
    if (!elem.isConnected) return null;
    const r = elem.getBoundingClientRect();
    let x = r.left + r.width / 2;
    let y = r.top + r.height / 2;

    // iframeのオフセットを毎回計算し直す（親のスクロールで変わるため）
    // iframeの中のiframeをたどりまくって相対座標を全部連結してビューポート座標に変換する
    let win: Window | null = elem.ownerDocument.defaultView; // 直属のwindowオブジェクト取得(iframeならiframeのwindow)

    // win!==window: トップではないのでiframeの中にいる
    // win.frameElement で、iframeのDOM要素を取得できる(nullならトップのwindowかクロスオリジン)
    while (win && win !== window && win.frameElement) {
      const frame = win.frameElement as HTMLElement;
      const fr = frame.getBoundingClientRect();
      x += fr.left + frame.clientLeft; // iframeのborder分
      y += fr.top + frame.clientTop;
      win = win.parent; // 視点を親のwindowに移す
    }
    return { x, y };
  }

  private startTracking(c: PositionedCandidate) {
    const update = () => {
      if (this.rafId !== null) return;
      this.rafId = requestAnimationFrame(() => {
        // 1フレームに1回だけ更新する
        // rafIdは、requestAnimationFrameが予約されているか判定するフラグ
        // 0なら予約されていない、0以外なら予約されている
        // ただ、オバーフロートかで予約あるのに0になることも可能性としてはあるので、nullで管理するのが安全
        // [requestAnimationFrame](https://developer.mozilla.org/ja/docs/Web/API/Window/requestAnimationFrame)

        this.rafId = null;

        const pos = this.elemCenter(c);
        // 照準の位置を更新、もう要素が消えていたら照準を破棄
        if (pos) {
          this.reticle?.updatePositionFromPx(pos.x, pos.y);
        } else {
          this.clear();
        }
      });
    };

    // 要素がいるwindowから、トップまでのwindowをすべて集める
    // iframe、windowどちらが動いても検知できるようにね
    const wins: Window[] = [];
    let w: Window | null = c.elem.ownerDocument.defaultView;
    while (w) {
      wins.push(w);
      if (w === window || !w.frameElement) break;
      w = w.parent;
    }

    // capture:true にして、ページ内のスクロールイベントをすべてキャプチャフェーズで拾う
    // 独習JSのp464参考
    // passive:trueにして、処理内でpreventDefaultを呼ばないことを明示してパフォーマンスを向上させる
    const opts = { capture: true, passive: true } as const;
    for (const win of wins) {
      win.addEventListener("scroll", update, opts);
      win.addEventListener("resize", update, opts);
    }

    this.stopTracking = () => {
      for (const win of wins) {
        win.removeEventListener("scroll", update, opts);
        win.removeEventListener("resize", update, opts);
      }
      if (this.rafId !== null) cancelAnimationFrame(this.rafId);
      this.rafId = null;
    };
  }
}
