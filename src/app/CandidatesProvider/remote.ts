import type {
  AgentId,
  CandidateId,
  CandidateInfo,
  Downlink,
  RectData,
  Report,
  RequestId,
  SessionId,
  Unsubscribe,
} from "../../transport/protocol.js";
import { createRandomId } from "../../utils/randomId.js";
import type { CandidateView } from "./../CandidatesManager.js";
import type { CandidateProvider } from "./interface.js";
const COLLECT_MS = 300; // 候補の報告を集める時間
const CLICK_TIMEOUT_MS = 2000;

type RemoteEntry = {
  agentId: AgentId;
  candidateId: CandidateId;
  score: number;
  reasons: string[];

  getRect: () => RectData | null;
};

export class RemoteCandidateProvider implements CandidateProvider {
  private readonly agentLink: Downlink;
  private readonly turnOffLink: Unsubscribe;
  private sessionId: SessionId | null = null;

  private readonly entries = new Map<string, RemoteEntry>(); // key → 候補
  private collecting: { done: () => void } | null = null;
  private readonly pendingClicks = new Map<RequestId, (ok: boolean) => void>();

  constructor({ agent }: { agent: Downlink }) {
    this.agentLink = agent;
    this.turnOffLink = agent.onReport(this.onReport); // 受け取りはここ1か所
  }

  // ── 受け取り:種類ごとに振り分ける ──
  private readonly onReport = (r: Report) => {
    if (r.sessionId !== this.sessionId) return; // 古い検索の報告は捨てる
    switch (r.type) {
      case "candidates": {
        if (!this.collecting) return; // 締め切り後に届いたものは捨てる ならびかえ後に候補が増えて選択がずれるのを防ぐため
        const extras = (r as LocalCandidatesReport).extras;
        r.candidates.forEach((c, i) => this.addEntry(c, extras[i]));


        
        break;
      }
      case "rect-update": {
        const e = this.entries.get(r.candidateId);
        if (e) e.getRect = () => r.rect;
        break;
      }
      case "click-result":
        this.pendingClicks.get(r.requestId)?.(r.ok);
        this.pendingClicks.delete(r.requestId);
        break;
    }
  };

  // ── 送る:各メソッドの中で send する ──
  fetch({ excludeFired = false } = {}): Promise<CandidateView[]> {
    this.entries.clear();
    const sessionId = createRandomId();
    this.sessionId = sessionId;
    this.agentLink.send({ type: "search-start", sessionId, excludeFired });

    return new Promise((resolve) => {
      const done = () => {
        clearTimeout(timer);
        this.collecting = null;
        resolve(Array.from(this.entries, remoteEntryToView));
      };
      const timer = setTimeout(done, COLLECT_MS);
      this.collecting = { done };
    });
  }

  fire(c: CandidateView): Promise<boolean> {
    const e = this.entries.get(c.key);
    if (!e || !this.sessionId) return Promise.resolve(false);
    const requestId = createRandomId();
    this.agentLink.send({
      type: "click",
      sessionId: this.sessionId,
      requestId,
      agentId: e.agentId,
      candidateId: e.candidateId,
    });

    return new Promise((resolve) => {
      this.pendingClicks.set(requestId, resolve);
      setTimeout(() => {
        if (this.pendingClicks.delete(requestId)) resolve(false); // 返事が来なければ失敗扱い
      }, CLICK_TIMEOUT_MS);
    });
  }

  focus(c: CandidateView | null) {
    // nullはフォーカス解除の意
    if (!this.sessionId) return;
    if (c === null) {
      this.agentLink.send({
        type: "focus",
        sessionId: this.sessionId,
        agentId: null,
        candidateId: null,
      });
      return;
    }
    const e = this.entries.get(c.key);
    if (!e) return; // その候補は知らないので無視する
    this.agentLink.send({
      type: "focus",
      sessionId: this.sessionId,
      agentId: e.agentId,
      candidateId: e.candidateId,
    });
  }

  setHighlight(on: boolean) {
    if (!this.sessionId) return;
    this.agentLink.send({
      type: "highlight",
      sessionId: this.sessionId,
      on,
      candidateIds: on ? [...this.entries.keys()] : undefined,
    });
  }

  private addEntry(c: CandidateInfo, extra: LocalCandidateExtra) {
    this.entries.set(c.candidateId, {
      agentId: c.agentId,
      candidateId: c.candidateId,
      score: c.score,
      reasons: c.reasons ?? [],
      getRect: extra.getRect, // トップのFrameAgentが作ったリアルタイムで更新し直せる関数
    });
  }
  clear() {
    this.collecting?.done(); // 待っている fetch を終わらせる
    this.pendingClicks.forEach((resolve) => resolve(false));
    this.pendingClicks.clear();
    if (this.sessionId)
      this.agentLink.send({ type: "search-end", sessionId: this.sessionId });
    this.sessionId = null;
    this.entries.clear();
  }

  destroy() {
    this.clear();
    this.turnOffLink();
  }
}

function remoteEntryToView([key, e]: [string, RemoteEntry]): CandidateView {
  return {
    key,
    score: e.score,
    reasons: e.reasons,
    getRect: () => {
      const r = e.getRect();
      if (!r) return null;
      return {
        x: r.x,
        y: r.y,
        width: r.width,
        height: r.height,
      };
    },
  };
}
// LocalLink を通るときだけ付く情報(postMessage には載せない)
export type LocalCandidateExtra = { getRect: () => RectData | null };

// トップの FrameAgent → RemoteCandidateProvider
type LocalCandidatesReport = Extract<Report, { type: "candidates" }> & {
  extras: LocalCandidateExtra[]; // candidates と同じ順番
};
