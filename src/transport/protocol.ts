// Controller と FrameAgent、FrameAgent 同士のやり取りで使う型の定義。
// 命令(Command)は上から下へ、報告(Report)は下から上へ流れる。

export const ATTR_CS_AGENT = "data-cs-agent";
// ───────────────────────────────────────────
// 基本の型
// ───────────────────────────────────────────

/** listener の登録を解除する関数 */
export type Unsubscribe = () => void;

/** FrameAgent ごとに起動時に決めるランダムID(crypto.randomUUID()) */
export type AgentId = string;

/** 候補ごとに振るランダムID。推測できないので、偽造対策も兼ねる */
export type CandidateId = string;

/** 検索1回ごとのID。前回の検索の報告が遅れて届いても無視できるようにする */
export type SessionId = string;

/** 命令と返事を対応させるID(クリック命令とその結果など) */
export type RequestId = string;

/**
 * 矩形。DOMRect はフレームをまたいで送れない(postMessage でコピーできない)ので、
 * プレーンなオブジェクトにする。
 */
export interface RectData {
  x: number;
  y: number;
  width: number;
  height: number;
}

// ───────────────────────────────────────────
// 報告に載せる候補の情報
// ───────────────────────────────────────────

export interface CandidateInfoInterm {
  agentId: AgentId;
  candidateId: CandidateId;
  score: number;
  /**
   * 受け取った側のフレームのビューポートを基準にした矩形。
   * 中継する FrameAgent が iframe の位置(frameOffset)を足してから上へ送るので、
   * Controller に届いた時点でトップ基準になっている。
   */
  adjustedRect: RectData;
  /** デバッグ用。本番では送らなくてよい */
  reasons?: string[];
}

export interface CandidateInfoFinal extends CandidateInfoInterm {
  /** この候補の DOMRect を返す関数。中継する FrameAgent が iframe の位置(frameOffset)を足してから上へ送るので、Controller に届いた時点でトップ基準になっている */
  getRect: () => RectData | null;
}

// ───────────────────────────────────────────
// 命令(上 → 下)
// ───────────────────────────────────────────

export type Command =
  /** 検索を開始する。各 FrameAgent は候補を探して報告する */
  | { type: "search-start"; sessionId: SessionId; excludeFired?: boolean }
  | {
      type: "highlight";
      sessionId: SessionId;
      on: boolean;
      candidateIds?: CandidateId[];
    }
  | {
      type: "focus";
      sessionId: SessionId;
      agentId: AgentId | null;
      candidateId: CandidateId | null;
    }

  /** 指定した候補をクリックする。agentId で宛先の FrameAgent まで中継される */
  | {
      type: "click";
      sessionId: SessionId;
      requestId: RequestId;
      agentId: AgentId;
      candidateId: CandidateId;
    }
  /** 検索を終える。各 FrameAgent は候補のマップを破棄する */
  | { type: "search-end"; sessionId: SessionId };

// ───────────────────────────────────────────
// 報告(下 → 上)
// ───────────────────────────────────────────

export type ClickFailureReason =
  | "inactive" // セッションが無効
  | "fire-failed" // クリック命令は届いたが、fire() が false を返した
  | "not-found"; // そのIDの候補を知らない

export type Report<C extends CandidateInfoInterm | CandidateInfoFinal> =
  /** 見つけた候補の一覧。中継されるたびに rect が上のフレーム基準に直される */
  | {
      type: "candidates";
      sessionId: SessionId;
      agentId: AgentId;
      candidates: C[];
    }
  /** 候補の矩形が更新されたことを報告 */
  | {
      type: "rect-update";
      sessionId: SessionId;
      agentId: AgentId;
      candidateId: CandidateId;
      rect: RectData;
    }
  /** クリック命令の結果 */
  | {
      type: "click-result";
      sessionId: SessionId;
      requestId: RequestId;
      ok: true;
    }
  | {
      type: "click-result";
      sessionId: SessionId;
      requestId: RequestId;
      ok: false;
      reason: ClickFailureReason;
    };
export type FinalReport = Report<CandidateInfoFinal>;
export type InterimReport = Report<CandidateInfoInterm>;
// ───────────────────────────────────────────
// 接続の両端
// ───────────────────────────────────────────

/**
 * 上向きの口。下にいる側(FrameAgent)が、上(親フレーム、またはトップでは Controller)と話すために持つ。
 */
export interface Uplink {
  /** 上から届く命令を受け取る */
  onCommand(cb: (cmd: Command) => void): Unsubscribe;
  /** 上へ報告する */
  report(r: FinalReport): void;
  destroy(): void;
}

/**
 * 下向きの口。上にいる側(Controller、または子フレームを持つ FrameAgent)が持つ。
 */
export interface Downlink {
  /**
   * 命令を下へ送る。
   * - search-start / search-end は全員に届ける
   * - click は agentId を見て、その FrameAgent がいる方向にだけ届ける
   */
  send(cmd: Command): void;
  /** 下から届く報告を受け取る */
  onReport(cb: (r: FinalReport) => void): Unsubscribe;
  destroy(): void;
}

/** 同じフレームの中で Controller と FrameAgent をつなぐ1本の接続 */
export interface LinkPair {
  /** FrameAgent に渡す */
  agentSide: Uplink;
  /** Controller に渡す */
  controllerSide: Downlink;
}

// ───────────────────────────────────────────
// postMessage で送るときの包み
// ───────────────────────────────────────────

/** 自分たちのメッセージかどうかを見分けるための名前空間 */
export const WIRE_NAMESPACE = "close-sniper" as const;

/** 形式を変えたら上げる。古い版のスクリプトと混ざっても誤動作しないようにする */
export const PROTOCOL_VERSION = 1 as const;

export type WireMessage =
  | {
      namespace: typeof WIRE_NAMESPACE;
      ver: typeof PROTOCOL_VERSION;
      dir: "down";
      cmd: Command;
    }
  | {
      namespace: typeof WIRE_NAMESPACE;
      ver: typeof PROTOCOL_VERSION;
      dir: "up";
      report: InterimReport; // postMessageでは関数を送れないので
    };

/** 届いたメッセージが自分たちのものか判定する。ページのメッセージは全部ここで弾く */
export function isWireMessage(data: unknown): data is WireMessage {
  if (typeof data !== "object" || data === null) return false;

  if (!("namespace" in data && "ver" in data && "dir" in data)) {
    return false;
  }
  return (
    data.namespace === WIRE_NAMESPACE &&
    data.ver === PROTOCOL_VERSION &&
    (data.dir === "down" || data.dir === "up")
  );
}

// ───────────────────────────────────────────
// 実装側で用意するファクトリ(シグネチャのみ)
// ───────────────────────────────────────────
//
// export function createLocalLink(): LinkPair;
//   トップ用。Controller と FrameAgent を関数呼び出しでつなぐ
//
// export function createParentLink(): Uplink;
//   子フレーム用。window.parent と postMessage でつなぐ。
//   命令は event.source === window.parent のものだけ受け付ける
//
// export function createChildrenLink(): Downlink;
//   子フレームたちへの下向きの口。
//   - 報告を受け取ったら event.source から送り元の iframe を特定し、
//     frameOffset で rect を直してから onReport に流す
//   - 報告に含まれる agentId と送り元の iframe の対応を覚えておき、
//     click 命令をその iframe にだけ転送する
/** LocalLink を通るときだけ付く情報。postMessage には載せない */

/** candidates 報告に extras(candidates と同じ順番)を足したもの */

export type ChildrenLink = Downlink & {
  destroy(): void;
};
