import type {
  CandidateId,
  Command,
  Downlink,
  Report,
  SessionId,
  Unsubscribe,
  Uplink,
} from "../transport/protocol.js";
import { createRandomId } from "../transport/randomId.js";
import { CloseCandidatesManager } from "./closeCandidatesManager.js";
import { HighlightManager } from "./highlightManager.js";

export class FrameAgent {
  private readonly uplink: Uplink;
  private readonly children: Downlink;
  private readonly agentId = createRandomId();
  private readonly unsubscribes: Unsubscribe[] = [];

  private sessionId: SessionId | null = null; // null = 検索していない
  private candidates = new Map<CandidateId, WeakRef<Element>>();
  private ccm: CloseCandidatesManager;
  private hm: HighlightManager;

  constructor(uplink: Uplink, children: Downlink) {
    this.uplink = uplink;
    this.children = children;
    this.ccm = new CloseCandidatesManager({
      refreshOnInit: false,
      onAfterRefresh: (candidates) => this.hm.highlight(candidates),
      onClearCandidates: (candidates) => this.hm.clearHighlight(candidates),
    });
    this.hm = new HighlightManager();
    this.unsubscribes.push(
      uplink.onCommand(this.onCommand),
      children.onReport(this.onChildReport),
    );
  }

  // コールバックに渡すのでthis固定のためにアロー関数で定義する
  private onCommand = (cmd: Command) => {
    // 自分の処理をしてから、this.#children.send(cmd) で下へ転送する
    switch (cmd.type) {
      case "search-start":
        this.sessionId = cmd.sessionId;
        this.ccm.refreshCandidates();
        break;
      case "click":
        if (this.sessionId !== cmd.sessionId) break; // セッションが違うので無視する
        if (this.agentId !== cmd.agentId) break; // 宛先が違うので無視する
        break;
      case "search-end":
        this.sessionId = null;
        this.ccm.clearCandidates();
        this.candidates.clear();
        break;
    }
    this.children.send(cmd);
  };

  private onChildReport = (r: Report) => {
    // 座標はすでに ChildrenLink が直しているので、そのまま上へ送る
    this.uplink.report(r);
  };

  destroy() {
    this.unsubscribes.forEach((off) => off());
    this.candidates.clear();
  }
}
