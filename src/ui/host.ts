import uiCss from "./ui.css";

const MAX_Z = 2147483647;

export type UiHost = {
  appendChild(el: HTMLElement): void;
  readonly root: ShadowRoot;
  destroy(): void;
};
export function createUiHost(): UiHost {
  const host = document.createElement("div");
  host.setAttribute("data-close-sniper", "");
  host.style.cssText = `position:fixed; inset:0; z-index:${MAX_Z}; pointer-events:none;`;

  // shadow DOMを使うことで、ページのCSSに影響されずにスタイルを適用できる
  //  [attachShadow](https://developer.mozilla.org/ja/docs/Web/API/Element/attachShadow)
  const root = host.attachShadow({ mode: "open" });

  const style = document.createElement("style");
  style.textContent = uiCss;
  root.appendChild(style);

  // ページの一番最後に置く（同じz-indexなら後ろの要素が上に来るので）
  document.documentElement.appendChild(host);

  return {
    appendChild(el: HTMLElement) {
      root.appendChild(el);
    },
    get root() {
      return root;
    },
    destroy() {
      host.remove();
    },
  };
}
