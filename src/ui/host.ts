import hostCss from "./host.css";
import { addStyles } from "./index.js";

const MAX_Z = 2147483647; // z-indexの最大値。CSS仕様上は無限大だが、ブラウザによってはこの値を超えると描画されないことがあるので、2^31-1にしておく

/**
 * UIホストの型定義
 * @property raise: UIホストを最前面に持ってくる。
 */
export type UiHost = {
  appendChild(el: HTMLElement): void;
  readonly root: ShadowRoot;
  destroy(): void;
  raise(): void;
};

/**
 * ページ全体の上にオーバーレイUIを配置するためのホスト要素を生成する
 *
 * ### なぜdocument.bodyじゃなくて、document.documentElement(htmlタグ直下)に追加するのか
 * - HTML構文仕様（WHATWG HTML Standard）上では、htmlタグ直下はheadとbodyだけだけど、HTMLパーサー経由ではなくJSのDOM API経由で配置された要素は自由移動されずそのまま保持・描画される
 * - ブラウザのレンダリングエンジンは、body直下でなくとも、documentElement配下にあれば描画してくれるので特段問題ない。
 * - 拡張機能やブックマークレットなどの外部スクリプト注入では、以下のような理由からhtmlタグ直下への配置が定石となってるのでアンチパターンというわけでもない
 *     - SPA等によるbody配下のDOM改変の書き換えや再描画に巻き込まれて消えるのを防ぐ
 *     - bodyに指定された、transform / overflow:hidden / zoomとかのCSSの影響を避ける
 *     - document_startとかで、bodyタグが未生成のタイミングでも問題なくぶち込める
 * @returns
 */
export function createUiHost(): UiHost {
  // UIホストのスタイル
  // popoverAPIで適用されるデフォルトのCSSを打ち消すスタイルも入っている
  const HOST_STYLE = [
    "position: fixed",
    "inset: 0",
    "width: 100%",
    "height: 100%",
    "margin: 0",
    "padding: 0",
    "border: none",
    "background: transparent",
    "overflow: visible",
    `z-index: ${MAX_Z}`,
    "pointer-events: none",
  ].join(";");

  const host = document.createElement("div");
  host.setAttribute("data-close-sniper", "");
  host.style.cssText = HOST_STYLE;

  // shadow DOMを使うことで、ページのCSSに影響されずにスタイルを適用できる
  //  [attachShadow](https://developer.mozilla.org/ja/docs/Web/API/Element/attachShadow)
  const root = host.attachShadow({ mode: "open" });
  const removeStyles = addStyles(root, hostCss);

  // ページの一番最後に置く（同じz-indexなら後ろの要素が上に来るので）
  document.documentElement.appendChild(host);

  // 一部の広告にz-indexで負けてしまうことが判明したので、popoverAPIを既定で使い、未対応ならz-indexでフォールバック
  // [popover API](https://developer.mozilla.org/ja/docs/Web/API/Popover_API)
  let usePopover = typeof host.showPopover === "function"; // Safari 16.4以降でサポートされるshowPopover APIを使うと、shadow DOM内の要素がフォーカスを受け取れるようになる

  const raise = () => {
    if (!usePopover) return;
    try {
      /// autoだと外側クリックやEscで閉じる上に、ページ側のpopoverまで閉じてしまうのでmanual
      host.setAttribute("popover", "manual");

      // 開き直すことで、topレイヤーに持ってくる。
      if (host.matches(":popover-open")) host.hidePopover();
      host.showPopover();
    } catch {
      usePopover = false;
      // popover属性が残っているとdisplay:noneになるので、外してz-indexでフォールバック
      host.removeAttribute("popover");
    }
  };

  raise();

  return {
    appendChild(el: HTMLElement) {
      root.appendChild(el);
    },
    get root() {
      return root;
    },
    destroy() {
      removeStyles();
      host.remove();
    },
    raise,
  };
}
