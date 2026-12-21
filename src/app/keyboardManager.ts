type KeyMap = Record<string, () => void>;

/**
 * @param isActivateKeyCombo: 起動に使うショートカットの設定用関数
 * @param isDeactivateKeyCombo: 終了に使うショートカットの設定用関数規定はEscキーで終了する設定
 * @param beforeActivate: 起動前に呼ばれる関数。返り値がtrueなら起動するけど、falseなら起動しない
 * @param onDeactivate: キーボードモード終了時に呼ばれる関数
 * @param keyMap: キーと関数のマッピング
 * @param repeatNotAllowdKeys: 押しっぱなしで連射させたくないキーのリスト
 */
export type KeyboardManagerOptions = {
  isActivateKeyCombo: (e: KeyboardEvent) => boolean;
  isDeactivateKeyCombo?: (e: KeyboardEvent) => boolean;
  beforeActivate: () => boolean | Promise<boolean>;
  onDeactivate: () => void;
  keyMap: KeyMap;
  repeatNotAllowdKeys?: Set<string>; // 押しっぱなしで連射させたくないキーのリスト
};

export class KeyboardManager {
  private isActive = false;
  private isActivateKeyCombo: (e: KeyboardEvent) => boolean;
  private isDeactivateKeyCombo: (e: KeyboardEvent) => boolean;
  private beforeActivate: () => boolean | Promise<boolean>;
  private onDeactivate: () => void;
  private keyMap: KeyMap;
  private repeatNotAllowdKeys: Set<string>;

  constructor(opts: KeyboardManagerOptions) {
    this.isActivateKeyCombo = opts.isActivateKeyCombo;
    this.isDeactivateKeyCombo =
      opts.isDeactivateKeyCombo ?? ((e) => e.key === "Escape");
    this.beforeActivate = opts.beforeActivate;
    this.onDeactivate = opts.onDeactivate;
    this.keyMap = opts.keyMap;
    this.repeatNotAllowdKeys = opts.repeatNotAllowdKeys ?? new Set();

    // capture:trueで一番最初にイベントを頂戴する

    window.addEventListener("keydown", this.handleKeyDown, {
      capture: true,
    });
    window.addEventListener("keyup", this.handleKeyUp, {
      capture: true,
    });
  }
  // (e)=> this.handleKeyDown(e)って渡すと、addEventListenerとは別の関数扱いされて正しくremoveEventListenerできないから、thisに登録した同じ関数を使うこと！！注意ね！！
  destroy() {
    window.removeEventListener("keydown", this.handleKeyDown, {
      capture: true,
    });
    window.removeEventListener("keyup", this.handleKeyUp, {
      capture: true,
    });
  }

  async activate() {
    this.isActive = await this.beforeActivate();
    if (this.isActive) console.log("KeyboardManager: activated");
  }

  deactivate() {
    if (!this.isActive) return;
    this.isActive = false;
    this.onDeactivate();
    console.log("KeyboardManager: deactivated");
  }

  private async handleKeyDown(e: KeyboardEvent) {
    if (e.isComposing) return; // IME入力中は無視

    if (!this.isActive) {
      if (!this.isActivateKeyCombo(e)) return;
      this.swallow(e);
      await this.activate();
      return;
    }

    // --以下モード中 --
    this.swallow(e);

    if (this.isDeactivateKeyCombo(e)) return this.deactivate();
    if (e.repeat && this.repeatNotAllowdKeys.has(e.key)) return;
    this.keyMap[e.key]?.();
  }

  /** keyupも止めないと、ページが反応する可能性ある */
  private handleKeyUp(e: KeyboardEvent) {
    if (this.isActive) this.swallow(e);
  }

  private swallow(e: KeyboardEvent) {
    e.preventDefault();
    e.stopImmediatePropagation(); // ページ側に渡さない
  }
}
