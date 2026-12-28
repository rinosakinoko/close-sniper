import type { PositionedCandidate } from "../../core/findCloseCandidates/types.js";
import {
  ATTR_CS_AGENT,
  type CandidateId,
  type Command,
  type Downlink,
  type FinalReport,
  type RectData,
  type SessionId,
  type Unsubscribe,
  type Uplink,
} from "../../transport/protocol.js";
import { createRandomId } from "../../utils/randomId.js";
import { CandidateStore } from "./store.js";

export class FrameAgent {
  private readonly uplink: Uplink;
  private readonly children: Downlink;
  private readonly agentId = createRandomId();
  private readonly unsubscribes: Unsubscribe[] = [];

  private sessionId: SessionId | null = null; // null = 検索していない
  private readonly store;

  constructor(uplink: Uplink, children: Downlink) {
    document.documentElement.setAttribute(ATTR_CS_AGENT, "");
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
        this.stopWatching();
        this.store.clear(); // 前回の塗りを消す
        this.sessionId = cmd.sessionId;
        const found = this.store.search(cmd.excludeFired);
        this.uplink.report({
          type: "candidates",
          sessionId: cmd.sessionId,
          agentId: this.agentId,
          candidates: found
            .map(([id, c]) => {
              const rect = rectOf(c);
              if (!rect) return null;
              return {
                agentId: this.agentId,
                candidateId: id,
                score: c.score,
                adjustedRect: rect,
                reasons: c.reasons,
                getRect: () => rectOf(c),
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
        if (c) this.startWatching(cmd.candidateId, c);
        break;
      }
    }
    this.children.send(cmd);
  };

  private readonly onChildReport = (r: FinalReport) => {
    // 座標はすでに ChildrenLink が直しているので、そのまま上へ送る
    this.uplink.report(r);
  };
  private watchRaf: number | null = null;

  private startWatching(id: CandidateId, c: PositionedCandidate) {
    let last = "";
    const tick = () => {
      if (!c.elem.isConnected) return; // DOMから消えたら止める
      const sessionId = this.sessionId;
      if (!sessionId) return;
      const r = rectOf(c);
      if (!r) return;
      const key = `${Math.round(r.x)},${Math.round(r.y)},${Math.round(r.width)},${Math.round(r.height)}`;
      if (key !== last) {
        last = key;
        this.uplink.report({
          type: "rect-update",
          sessionId: sessionId,
          agentId: this.agentId,
          candidateId: id,
          rect: r,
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
    this.store.destroy();
    this.unsubscribes.forEach((off) => off());
  }
}

/** このフレーム基準の矩形。同一オリジンの子 iframe の中の要素も含めて正しく計算する */
function rectOf(c: PositionedCandidate): RectData | null {
  if (!c.elem.isConnected) return null;
  const off = c.frameOffset();
  if (!off) return null;
  const r = c.elem.getBoundingClientRect();
  return { x: r.x + off.x, y: r.y + off.y, width: r.width, height: r.height };
}

/*
FrameAgent 側の対応

Uplink.report が FinalReport を受け取るようになるので、FrameAgent が自分の候補を報告するときも getRect を付ける必要があります。前回の rectOf(c) を使います。

```ts
candidates: found.flatMap(([id, c]) => {
  const rect = rectOf(c);
  if (!rect) return [];
  return [{
    agentId: this.agentId,
    candidateId: id,
    score: c.score,
    reasons: c.reasons,
    adjustedRect: rect,          // 自分基準の数値(親へ送る用)
    getRect: () => rectOf(c),    // 毎回計算する関数(トップで Provider が使う)
  }];
}),
```
ちなみに flatMap で空配列を返す書き方にすると、map のあとで null を取り除く filter が不要になります。

*/
