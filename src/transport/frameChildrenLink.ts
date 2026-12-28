import { frameOffset } from "../core/index.js";
import {
  isWireMessage,
  PROTOCOL_VERSION,
  WIRE_NAMESPACE,
  type AgentId,
  type CandidateId,
  type Command,
  type RectData,
  type FinalReport,
  type ChildrenLink,
  type Unsubscribe,
  type WireMessage,
  type CandidateInfoFinal,
} from "./protocol.js";

/** 中継した候補の記録。via の位置は描くたびに計算し、rectInFrame は rect-update で書き換える */
type Relayed = { via: HTMLIFrameElement; rectInFrame: RectData };

/**
 * - フレームが「自分の**直下**の子フレームたち」とやり取りするための窓口
 * - フレームが自分の直下の子供たちにメッセージを送信する・直下の子供たちからメッセージを受け取って処理することを仲介する。postMessageの隠蔽。
 * - クロスオリジン貫通
 */
export class FrameChildrenLink implements ChildrenLink {
  private readonly win: Window & typeof globalThis;
  private readonly listeners = new Set<(r: FinalReport) => void>();

  /** agentId → その FrameAgent がいる方向の直下の iframe(click / focus の転送先) */
  private readonly routes = new Map<AgentId, HTMLIFrameElement>();
  /** candidateId → 中継した候補の記録 */
  private readonly relayed = new Map<CandidateId, Relayed>();

  /** 子フレームから届いた報告をリスナーに通知する */
  private readonly notifyListeners = (r: FinalReport) =>
    this.listeners.forEach((cb) => cb(r));

  constructor(win: Window & typeof globalThis) {
    this.win = win;
    this.win.addEventListener("message", this.onMessage);
  }

  /** 下(子フレーム)から報告が届いたときに呼んでほしい関数を、ChildrenLink に預けておくための窓口 */
  onReport(cb: (r: FinalReport) => void): Unsubscribe {
    this.listeners.add(cb);
    return () => this.listeners.delete(cb);
  }

  destroy() {
    this.win.removeEventListener("message", this.onMessage);
    this.listeners.clear();
    this.routes.clear();
    this.relayed.clear();
  }

  //****************
  // *下方向の送信 =>
  //****************
  send(cmd: Command) {
    // 新しい検索 / 終了のときは、前回の転送先と記録を捨てる
    if (cmd.type === "search-start" || cmd.type === "search-end") {
      this.routes.clear();
      this.relayed.clear();
    }

    // 宛先付きの命令は、その FrameAgent がいる方向にだけ送る
    const targetAgent = (cmd: Command): AgentId | null => {
      if (cmd.type === "click") return cmd.agentId;
      if (cmd.type === "focus") return cmd.agentId;
      return null;
    };
    const targetAgentId = targetAgent(cmd);

    if (targetAgentId !== null) {
      const via = this.routes.get(targetAgentId);
      if (via?.isConnected) this.postTo(via, cmd);
      // focus は「宛先以外は見張りをやめる」意味も持つので、宛先以外にも届ける
      if (cmd.type === "focus") this.broadcastExcept(cmd, via);
      return;
    }

    // それ以外(search-start / search-end / highlight / focus の解除)は全員に送る
    this.broadcastExcept(cmd);
  }

  private postTo(iframe: HTMLIFrameElement, cmd: Command) {
    const msg: WireMessage = {
      namespace: WIRE_NAMESPACE,
      ver: PROTOCOL_VERSION,
      dir: "down",
      cmd,
    };
    iframe.contentWindow?.postMessage(msg, "*");
  }

  private broadcastExcept(cmd: Command, except?: HTMLIFrameElement) {
    for (const f of this.win.document.querySelectorAll("iframe")) {
      if (f !== except) this.postTo(f, cmd);
    }
  }

  //****************
  // *下方向の送信 <=
  //****************

  // ****************
  // *下方向からの受信 =>
  // ****************

  private readonly onMessage = (e: MessageEvent) => {
    if (!isWireMessage(e.data) || e.data.dir !== "up") return;
    const via = this.findChildIframe(e.source);
    if (!via) return; // 自分の直下の子から以外は無視する(孫や他人のメッセージ)孫以下は既に中継で補正済み
    const r = e.data.report;

    switch (r.type) {
      case "candidates": {
        const off = frameOffset([via]);
        if (!off) return; // iframe が外れていたら捨てる
        const candidates: CandidateInfoFinal[] = [];

        this.routes.set(r.agentId, via);
        for (const c of r.candidates) {
          this.routes.set(c.agentId, via);
          const entry: Relayed = { via, rectInFrame: c.adjustedRect };
          this.relayed.set(c.candidateId, entry);

          // 中間フレーム用: 自分基準に直した数値(ParentLink がこれを親へ送る)
          candidates.push({
            ...c,
            adjustedRect: addOffset(c.adjustedRect, off),
            getRect: () => {
              if (!entry.via.isConnected) return null;
              const o = frameOffset([entry.via]);
              return o ? addOffset(entry.rectInFrame, o) : null;
            },
          });
        }
        this.notifyListeners({ ...r, candidates });
        break;
      }

      case "rect-update": {
        const entry = this.relayed.get(r.candidateId);
        if (!entry) return;
        entry.rectInFrame = r.rect; // トップではこれだけで getRect が新しい位置を返す
        const off = frameOffset([via]);
        if (off) this.notifyListeners({ ...r, rect: addOffset(r.rect, off) }); // 中間フレームではさらに上へ
        break;
      }

      case "click-result":
        // click-result など座標を含まない報告はそのまま上へ
        // eslintでdefaultだけはエラーになるので、明示的にcaseで対応してます
        this.notifyListeners(r);
    }
  };

  /** event.source と一致する contentWindow を持つ**直下** の iframe を探す */
  private findChildIframe(
    source: MessageEventSource | null,
  ): HTMLIFrameElement | null {
    if (!source) return null;
    for (const f of this.win.document.querySelectorAll("iframe")) {
      if (f.contentWindow === source) return f;
    }
    return null;
  }
  // ****************
  // *下方向からの受信 <=
  // ****************
}

function addOffset(r: RectData, o: { x: number; y: number }): RectData {
  return { x: r.x + o.x, y: r.y + o.y, width: r.width, height: r.height };
}
