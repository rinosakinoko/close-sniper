import type {
  CandidateId,
  Command,
  Downlink,
  Report,
  SessionId,
  Unsubscribe,
  Uplink,
} from "../../transport/protocol.js";
import { createRandomId } from "../../utils/randomId.js";
import { CandidateStore } from "./store.js";

export class FrameAgent {
  private readonly uplink: Uplink;
  private readonly children: Downlink;
  private readonly agentId = createRandomId();
  private readonly unsubscribes: Unsubscribe[] = [];

  private sessionId: SessionId | null = null; // null = 検索していない
  private readonly candidates = new Map<CandidateId, WeakRef<Element>>();
  private readonly store;

  constructor(uplink: Uplink, children: Downlink) {
    this.uplink = uplink;
    this.children = children;
    this.store = new CandidateStore();
    this.unsubscribes.push(
      uplink.onCommand(this.onCommand),
      children.onReport(this.onChildReport),
    );
  }

  // コールバックに渡すのでthis固定のためにアロー関数で定義する
  private readonly onCommand = (cmd: Command) => {
    // 自分の処理をしてから、this.#children.send(cmd) で下へ転送する
    switch (cmd.type) {
      case "search-start": {
        this.sessionId = cmd.sessionId;
        const found = this.store.search(cmd.excludeFired);
        this.uplink.report({
          type: "candidates",
          sessionId: cmd.sessionId,
          agentId: this.agentId,
          candidates: found
            .map(([id, c]) => {
              const off = c.frameOffset();
              if (!off) return null;
              const rect = c.elem.getBoundingClientRect();
              this.candidates.set(id, new WeakRef(c.elem));
              return {
                agentId: this.agentId,
                candidateId: id,
                score: c.score,
                adjustedRect: {
                  x: rect.x + off.x,
                  y: rect.y + off.y,
                  width: rect.width,
                  height: rect.height,
                },
                reasons: c.reasons,
              };
            })
            .filter((c): c is NonNullable<typeof c> => !!c),
        });
        break;
      }
      case "click": {
        if (this.agentId !== cmd.agentId) break; // 自分宛てでなければ子へ転送されるだけ
        const ok =
          this.sessionId === cmd.sessionId && this.store.fire(cmd.candidateId);
        this.uplink.report(
          ok
            ? {
                type: "click-result",
                sessionId: cmd.sessionId,
                requestId: cmd.requestId,
                ok: true,
              }
            : {
                type: "click-result",
                sessionId: cmd.sessionId,
                requestId: cmd.requestId,
                ok: false,
                reason:
                  this.sessionId !== cmd.sessionId ? "inactive" : "not-found",
              },
        );
        break;
      }
      case "search-end":
        this.sessionId = null;
        this.store.clear();
        this.candidates.clear();
        this.stopWatching();
        break;
      case "highlight":
        if (this.sessionId !== cmd.sessionId) break; // セッションが違うので無視する
        this.store.setHighlight(cmd.on);
        break;
      case "focus": {
        if (this.sessionId !== cmd.sessionId) break;
        this.stopWatching();
        if (cmd.agentId !== this.agentId || !cmd.candidateId) break; // 自分宛てでなければ止めるだけ
        const c = this.store.get(cmd.candidateId);
        if (c) this.startWatching(cmd.candidateId, c.elem);
        break;
      }
    }
    this.children.send(cmd);
  };

  private readonly onChildReport = (r: Report) => {
    // 座標はすでに ChildrenLink が直しているので、そのまま上へ送る
    this.uplink.report(r);
  };
  private watchRaf: number | null = null;

  private startWatching(id: CandidateId, elem: Element) {
    let last = "";
    const tick = () => {
      if (!elem.isConnected) return; // DOMから消えたら止める
      const sessionId = this.sessionId;
      if (!sessionId) return;
      const r = elem.getBoundingClientRect();
      const key = `${Math.round(r.x)},${Math.round(r.y)},${Math.round(r.width)},${Math.round(r.height)}`;
      if (key !== last) {
        last = key;
        this.uplink.report({
          type: "rect-update",
          sessionId: sessionId,
          agentId: this.agentId,
          candidateId: id,
          rect: toRectData(r),
        });
      }
      this.watchRaf = requestAnimationFrame(tick);
    };
    this.watchRaf = requestAnimationFrame(tick);
  }

  private stopWatching() {
    if (this.watchRaf !== null) cancelAnimationFrame(this.watchRaf);
    this.watchRaf = null;
  }

  destroy() {
    this.stopWatching();
    this.unsubscribes.forEach((off) => off());
    this.candidates.clear();
  }
}
