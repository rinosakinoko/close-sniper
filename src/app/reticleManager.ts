import { createReticle, type Reticle } from "./../ui/reticle.js";
import type { PositionedCandidate } from "./../core/findCloseCandidates/types.js";
import { frameOffset } from "../core/index.js";

export class ReticleManager {
  private reticle: Reticle | null = null;
  private rafId: number | null = null;
  private isTracking: boolean = false;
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

    const offset = frameOffset(c.frames);
    if (!offset) return null;
    x += offset.x;
    y += offset.y;
    return { x, y };
  }

  /** 要素の位置を追跡し、照準を更新する
   * 現状照準は1つしかないので、毎フレーム更新しても問題ないという判断。
   * @param c - 追跡する要素
   */
  private startTracking(c: PositionedCandidate) {
    if (this.isTracking || this.rafId !== null) return; // すでにトラッキング中なら何もしない

    const update = () => {
      if (!this.isTracking) return; // トラッキングが終了していたら何もしない
      this.rafId = null; // 予約が実行されたので、予約フラグを解除する

      const pos = this.elemCenter(c);
      // 照準の位置を更新、もう要素が消えていたら照準を破棄
      if (pos) {
        this.reticle?.updatePositionFromPx(pos.x, pos.y);
        this.rafId = requestAnimationFrame(update);
      } else {
        this.clear();
      }
    };

    // requestAnimationFrameについての補足：
    // 次の描画時に処理するように予約する
    // 1フレームごとに処理を繰り返すために使用している
    // rafIdは、requestAnimationFrameが予約されているか判定するフラグ
    // 0なら予約されていない、0以外なら予約されている
    // ただ、オバーフロートかで予約あるのに0になることも可能性としてはあるので、nullで管理するのが安全
    // [requestAnimationFrame](https://developer.mozilla.org/ja/docs/Web/API/Window/requestAnimationFrame)

    this.isTracking = true;
    this.stopTracking = () => {
      this.isTracking = false;
      if (this.rafId !== null) cancelAnimationFrame(this.rafId);
      this.rafId = null;
    };

    update(); // 全部の準備を整えてから、update関数を回し始める
  }
}
