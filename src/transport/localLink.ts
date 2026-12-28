import type { Command, Downlink, FinalReport, Uplink } from "./protocol.js";
/*
queueMicrotask は、「今の処理が終わった直後に実行して」とお願いする関数です。これを使わずにその場で呼ぶと、今の RemoteCandidateProvider.fetch ではトップの候補が全部捨てられます。

今の fetch は、次の順番で動いています。

1. search-start を send する
2. new Promise(...) の中で this.collecting を設定する

LocalLink がその場で呼ぶ作りだと、1 の send の中でトップの FrameAgent がすぐ探して report し、Provider の onReport まで一気に進みます。そのときはまだ 2 が実行されていないので、this.collecting が null のままです。その結果「締め切り後に届いた報告」と判断され、捨てられてしまいます。

対策は2つあり、両方入れておくのがおすすめです。

- LocalLink の受け渡しを queueMicrotask で遅らせる:postMessage も必ず非同期で届くので、それと同じ性質になります。トップでも子フレームでも、報告が「送った処理のあと」に届くという前提が揃うので、同じ種類のバグを防げます。
- fetch で、collecting を設定してから send する:順番に依存しない書き方にしておきます。

*/

export class LocalLink {
  private readonly commandListeners = new Set<(cmd: Command) => void>();
  private readonly reportListeners = new Set<(r: FinalReport) => void>();

  /** トップの FrameAgent に渡す */
  readonly agentSide: Uplink = {
    onCommand: (cb) => {
      this.commandListeners.add(cb);
      return () => this.commandListeners.delete(cb);
    },
    report: (r) => {
      // getRect 付きのまま渡す(toInterim はしない)
      queueMicrotask(() => this.reportListeners.forEach((cb) => cb(r)));
    },
    destroy: () => {},
  };

  /** RemoteCandidateProvider に渡す*/
  readonly controllerSide: Downlink = {
    send: (cmd) => {
      queueMicrotask(() => this.commandListeners.forEach((cb) => cb(cmd)));
    },
    onReport: (cb) => {
      this.reportListeners.add(cb);
      return () => this.reportListeners.delete(cb);
    },
    destroy: () => {},
  };

  destroy() {
    this.commandListeners.clear();
    this.reportListeners.clear();
  }
}
