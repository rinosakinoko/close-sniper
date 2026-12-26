import type { Transport } from "../transport/interface.js";

export class FrameAgent {
  private state: "idle" | "searching" = "idle";
  private candidates = new Map<string, WeakRef<Element>>();

  constructor(private readonly uplink: Uplink) {
    uplink.onCommand(this.handle); // アロー関数のプロパティなので this が外れない
  }

  // ハンドラとして外部に登録するので、this固定のアロー関数として定義する
  private handle = (cmd: Command) => {
    switch (cmd.type) {
      case "search-start":
        this.state = "searching";
        /* ... */ break;
      case "click":
        /* ... */ break;
      case "search-end":
        this.state = "idle";
        this.candidates.clear();
        break;
    }
  };

  destroy() {
    /* listenerを外す */
  }
}
