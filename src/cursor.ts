// オーバーレイ/フローティングボタン・クリックバーはすべて同じオーバーレイに置いた方が管理しやすいことを頭に入れておこうぜ
import devCss from "./dev.css";

export function createOverlay() {
  // 1. ホスト要素
  const host = document.createElement("div");
  host.style.cssText =
    "position:fixed; inset:0; z-index:2147483647; pointer-events:none;";

  // 2. 小部屋を付ける
  const root = host.attachShadow({ mode: "closed" });

  // 3. スタイルと中身を入れる
  const style = document.createElement("style");
  style.textContent = devCss;
  root.appendChild(style);

  // ページの一番最後に置く（同じz-indexなら後ろの要素が上に来る）
  document.documentElement.appendChild(host);

  return {
    addReticle(x: number, y: number) {
      const el = document.createElement("div");
      el.className = "reticle";
      el.style.left = `${x}px`;
      el.style.top = `${y}px`;
      el.innerHTML = `<svg viewBox="0 0 32 32" aria-hidden="true"><circle cx="16" cy="16" r="9" /><circle cx="16" cy="16" r="4" /><line x1="16" y1="2" x2="16" y2="12" stroke-linecap="round"/><line x1="16" y1="20" x2="16" y2="30" stroke-linecap="round"/><line x1="2" y1="16" x2="12" y2="16" stroke-linecap="round"/><line x1="20" y1="16" x2="30" y2="16" stroke-linecap="round"/></svg>`;
      root.appendChild(el);
      return el;
    },
    destroy() {
      host.remove();
    },
  };
}
