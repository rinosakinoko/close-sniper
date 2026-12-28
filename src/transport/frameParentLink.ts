import {
  isWireMessage,
  PROTOCOL_VERSION,
  WIRE_NAMESPACE,
  type Command,
  type FinalReport,
  type InterimReport,
  type Unsubscribe,
  type Uplink,
  type WireMessage,
} from "./protocol.js";

/*
 クロスオリジンの親フレームでも、window.postMessage はセキュリティ的に許されているので、親フレームとの通信は postMessage で行う。

クロスオリジンでも、window.parent や iframe.contentWindow は null にはならず、相手の window を指す特別なオブジェクト(WindowProxy)が返ってくる。ただし、触れるのはごく一部のプロパティとメソッドだけで、それ以外に触ると SecurityError になる。postMessageはそのうち数少ない手段の一つである。
そもそもpostMessageは、同一オリジンポリシーで分けられたページ同士が、安全にやり取りするための正式な手段として実装された。

この許可不許可はHTMLの仕様で決まっているので、ブラウザの実装によって変わることはない。postMessageは、クロスオリジンでも使えるように設計されている。

本来は、targetOrigin と event.origin で相手を限定して使うのが正しい使い方。しかし、CloseSniper では、広告 iframe のオリジンが事前に分からないので、"*" で送り、event.source(どの window から来たか)で相手を確認している。その代わり、
「偽造されても困らない設計」(推測できない ID、自分で見つけた候補しか押さない、など)で安全性を補っている。
*/

export class FrameParentLink implements Uplink {
  private readonly listeners = new Set<(cmd: Command) => void>();
  private readonly win;

  constructor(win: Window & typeof globalThis) {
    this.win = win;
    this.win.addEventListener("message", this.onMessage);
  }

  // 上へ送る:親の window に message イベントを起こす
  report(r: FinalReport) {
    const msg: WireMessage = {
      namespace: WIRE_NAMESPACE,
      ver: PROTOCOL_VERSION,
      dir: "up",
      report: toInterim(r), // getRect を外す(関数は送れないため)
    };
    this.win.parent.postMessage(msg, "*"); // クロスオリジンでも、window.parent.postMessage は許可されている
  }

  // 上から受け取る:自分の window に届いた message を聞く
  private readonly onMessage = (e: MessageEvent) => {
    if (e.source !== this.win.parent) return; // 親以外からの命令は無視する
    if (!isWireMessage(e.data) || e.data.dir !== "down") return;
    const cmd = e.data.cmd;
    this.listeners.forEach((cb) => cb(cmd));
  };

  onCommand(cb: (cmd: Command) => void): Unsubscribe {
    this.listeners.add(cb);
    return () => this.listeners.delete(cb);
  }

  destroy() {
    this.win.removeEventListener("message", this.onMessage);
    this.listeners.clear();
  }
}

function toInterim(r: FinalReport): InterimReport {
  if (r.type !== "candidates") return r;
  return {
    ...r,
    candidates: r.candidates.map(({ getRect: _drop, ...rest }) => rest),
  };
}
