type KeyMap = Record<string, () => void>;

/**
 * @param isActivateKey: 起動に使うショートカットの設定用関数 ここに登録されたキーはDeactivateモード中常にに監視される。
 * @param isDeactivateKey: 終了に使うショートカットの設定用関数規定はEscキーで終了する設定
 * @param onActivateKey: 起動ショートカットが押されたときに実行される関数。この関数内で、起動させるかどうかを決める
 * @param onDeactivateKey: 終了ショートカットが押されたときに実行される関数。この関数内で、終了させるかどうかを決める
 * @param keyMap: キーと関数のマッピング
 * @param repeatNotAllowdKeys: 押しっぱなしで連射させたくないキーのリスト
 */
export type KeyboardManagerOptions = {
  isActivateKey: (e: KeyboardEvent) => boolean;
  isDeactivateKey?: (e: KeyboardEvent) => boolean;
  onActivateKey?: () => void;
  onDeactivateKey?: () => void;
  keyMap: KeyMap;
  repeatNotAllowdKeys?: Set<string>; // 押しっぱなしで連射させたくないキーのリスト
};

/**
 *
 * キーボード管理クラス
 * 責任は、もっぱらどのキーが押されたかを監視すること。
 * 起動・終了の判断は呼び出し側に任せる、呼び出し側に任せる。
 * どのキーが押されたときに何をするかの判定も、呼び出し側に任せる。
 * @param opts: オプション
 */
export class KeyboardManager {
  private isActive = false;
  private isActivateKey: (e: KeyboardEvent) => boolean;
  private isDeactivateKey: (e: KeyboardEvent) => boolean;
  private onActivateKey: () => void;
  private onDeactivateKey: () => void;
  private keyMap: KeyMap;
  private repeatNotAllowdKeys: Set<string>;

  constructor(opts: KeyboardManagerOptions) {
    this.isActivateKey = opts.isActivateKey;
    this.isDeactivateKey = opts.isDeactivateKey ?? ((e) => e.key === "Escape");
    this.onActivateKey = opts.onActivateKey ?? (() => {});
    this.onDeactivateKey = opts.onDeactivateKey ?? (() => {});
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

  activate() {
    if (this.isActive) return;
    this.isActive = true;
    console.log("KeyboardManager: activated");
  }

  deactivate() {
    if (!this.isActive) return;
    this.isActive = false;
    console.log("KeyboardManager: deactivated");
  }

  // イベントリスナーに渡すので、this固定用にアロー関数にしておく。JSのthisの仕様ややこしいので適宜復習しようね
  private handleKeyDown = (e: KeyboardEvent) => {
    if (e.isComposing) return; // IME入力中は無視

    if (!this.isActive) {
      if (!this.isActivateKey(e)) return;
      this.swallow(e);
      this.onActivateKey();
      return;
    }

    // --以下モード中 --
    this.swallow(e);

    if (this.isDeactivateKey(e)) return this.onDeactivateKey();
    if (e.repeat && this.repeatNotAllowdKeys.has(e.key)) return;
    this.keyMap[e.code]?.();
  };

  /** keyupも止めないと、ページが反応する可能性ある */
  private handleKeyUp = (e: KeyboardEvent) => {
    if (this.isActive) this.swallow(e);
  };

  private swallow(e: KeyboardEvent) {
    e.preventDefault();
    e.stopImmediatePropagation(); // ページ側に渡さない
  }
}
