import { releaseFocusFromIframe } from "../core/index.js";

import {
  createUiHost,
  popToast,
  MenuManager,
  KeyboardManager,
  CHEVRON_DOWN,
  HitEffectManager,
  createSvgIcon,
  CHEVRON_UP,
  EXPLOSION,
} from "./../ui/index.js";
import { CandidatesManager } from "./CandidatesManager.js";
import type { CandidateProvider } from "./CandidatesProvider/interface.js";

import { ReticleManager } from "./reticleManager.js";

export type CloseSniperOptions = {
  provider: CandidateProvider;
  onDestroy?: () => void;
  autoStart?: boolean;
};
export class CloseSniper {
  private readonly uiHost;
  private readonly mm: MenuManager;
  private readonly rm: ReticleManager; // rmの処理はすべてccmのハンドラ内で行うようにする
  private readonly km: KeyboardManager;
  private readonly cm: CandidatesManager;
  private readonly hem: HitEffectManager;
  private readonly onDestroy: () => void;

  // 二重終了防止フラグ
  private destroyed = false;

  constructor({ provider, onDestroy, autoStart = false }: CloseSniperOptions) {
    this.onDestroy = onDestroy ?? (() => {});

    this.uiHost = createUiHost();
    this.rm = new ReticleManager();

    this.cm = new CandidatesManager(provider, {
      onSetFocus: (candidate) => {
        if (candidate) {
          this.rm.setTarget(candidate, this.uiHost.root);
        } else {
          this.rm.clear();
        }
      },
    });
    this.km = new KeyboardManager({
      isActivateKey: (e) => {
        // Alt + Shift + X で起動するようにする。AltGr + Shift + X でも起動するようにする。ただし、AltGr + Shift + X に別の文字が割り当てられている配列では、入力を優先する
        if (e.code !== "KeyX" || !e.shiftKey) return false;
        if (e.altKey) return true;
        return e.getModifierState("AltGraph") && e.key.toLowerCase() === "x";
      },
      onActivateKey: () => void this.readyAndAim(),
      onDeactivateKey: () => this.standDown(),
      keyMap: {
        ArrowRight: () => this.nextCandidate(),
        ArrowUp: () => this.prevCandidate(),
        ArrowLeft: () => this.prevCandidate(),
        ArrowDown: () => this.nextCandidate(),
        KeyL: () => this.nextCandidate(),
        KeyH: () => this.prevCandidate(),
        KeyK: () => this.prevCandidate(),
        KeyJ: () => this.nextCandidate(),
        Enter: () => void this.fire(),
        NumpadEnter: () => void this.fire(),
        Space: () => void this.fire(),
      },
    });

    this.mm = new MenuManager({
      root: this.uiHost.root,
      onTapIcon: (isOpen) =>
        void (isOpen ? this.standDown() : this.readyAndAim()),
      onDragStart: () => this.standDown(),

      actions: [
        {
          ariaLabel: "Previous Candidate",
          content: () => createSvgIcon(CHEVRON_UP),
          className: "action-btn-prev",
          onClick: () => this.prevCandidate(),
        },
        {
          ariaLabel: "FIRE!",
          content: () => {
            const label = document.createElement("span");
            label.className = "fire-label";
            label.textContent = "FIRE!";
            const fragment = document.createDocumentFragment();
            fragment.append(createSvgIcon(EXPLOSION), label);
            return fragment;
          },
          className: "action-btn-fire",
          onClick: () => void this.fire(),
        },
        {
          ariaLabel: "Next Candidate",
          content: () => createSvgIcon(CHEVRON_DOWN),
          className: "action-btn-next",
          onClick: () => this.nextCandidate(),
        },
      ],
    });
    this.hem = new HitEffectManager(this.uiHost.root);

    if (autoStart) void this.readyAndAim();
  }

  /**
   * ページ内の候補を検索する
   * @returns 候補が見つかった場合はtrue、見つからなかった場合はfalse
   */
  private async searchCandidates(): Promise<boolean> {
    const found = await this.cm.refresh();
    if (found === null) return false; // 途中でキャンセルされた場合はfalseを返す
    popToast({
      root: this.uiHost.root,
      msg:
        found > 0
          ? `候補を ${found}件 見つけました`
          : "候補が見つかりませんでした",
    });
    console.table(
      this.cm.allCandidates?.map((c) => ({
        score: c.score,
        reason: c.reasons.join(", "),
      })),
    );
    return found > 0;
  }

  private nextCandidate(): void {
    this.cm.next();
  }

  private prevCandidate(): void {
    this.cm.prev();
  }

  private async readyAndAim() {
    this.uiHost.raise(); // とりあえず最初にUIホストを最前面に持ってくる
    releaseFocusFromIframe(); // 先にiframeをクリックしているユーザー対策
    const shouldOpen = await this.searchCandidates();
    if (!shouldOpen) return;
    this.km.activate();
    this.mm.open();
  }
  private standDown() {
    this.cm.clear();
    this.rm.clear();
    this.km.deactivate();
    this.mm.close();
  }
  private async fire() {
    const candidate = this.cm.focusedCandidate;
    if (!candidate) return;
    const rect = candidate.getRect();
    await this.cm.fire(candidate);
    releaseFocusFromIframe(); // 早めにフォーカスを取り戻せるなら取り戻す
    this.uiHost.raise(); // FIRE!ボタンを押した後に、別の広告が前面に出てきてしまうことがあるので、FIRE!ボタンを押した後にUIホストを最前面に持ってくる
    if (rect) this.hem.spawn(rect.x + rect.width / 2, rect.y + rect.height / 2);

    const count = await this.cm.refresh({ excludeFired: true });
    releaseFocusFromIframe(); // 遅れてフォーカスさせるサイトが存在するので保険として再度奪う ▶ 閉じるボタンが消えるとフォーカスの行き場がなくなるので、モーダルを開く前にいた要素へ戻すのが推奨されている。この時閉じるモーションがあるとサイト側のフォーカス戻しがその分遅れる。なので再度保険として。これよりも遅いサイトも勿論あるzoy。困ったらそん時考えよ

    if (count === null) return; // 途中でキャンセルされた場合は何もしない
    if (count > 0) return; // まだ候補が残っている場合は何もしない
    this.standDown();
    popToast({
      root: this.uiHost.root,
      msg: "すべての候補に痛撃を与えました",
    });
  }

  toggle(): void {
    if (this.mm.isOpen()) this.standDown();
    else void this.readyAndAim();
  }

  destroy() {
    if (this.destroyed) return;
    this.destroyed = true;
    this.mm.destroy();
    this.rm.clear();
    this.cm.destroy();
    this.km.destroy();
    this.hem.destroy();
    this.uiHost.destroy();
    this.onDestroy();
  }
}
