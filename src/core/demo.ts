// close-finder.js
// 押しづらい広告の×ボタンを見つけて光らせ、大きなタップ領域を重ねるスクリプト。
// ブックマークレット / iOSショートカット / 拡張のcontent script で共通利用する想定。
// もう一度実行すると元に戻る（トグル）。
(() => {
  const NS = "__closeFinder";
  if (window[NS]) {
    window[NS].destroy();
    return;
  }

  const Z = 2147483647;
  const HIT_SIZE = 56; // 拡大タップ領域の最小直径(px)
  const STRONG = 5; // このスコア以上 → 拡大タップ領域
  const WEAK = 3; // このスコア以上 → 光らせるだけ

  const CLOSE_TEXT = /^(×|✕|✖|╳|x|close|閉じる|とじる)$/i;
  const CLOSE_LABEL = /(close|dismiss|閉じる|とじる|消す|skip|スキップ)/i;
  const CLOSE_IDCLS = /(close|dismiss|btn-x|icon-x)/i;

  // ---------- 判定 ----------
  const fixedCache = new WeakMap();
  function fixedAncestor(el) {
    for (let n = el; n && n !== document.body; n = n.parentElement) {
      if (fixedCache.has(n)) return fixedCache.get(n);
      const p = getComputedStyle(n).position;
      if (p === "fixed" || p === "sticky") {
        fixedCache.set(el, n);
        return n;
      }
    }
    fixedCache.set(el, null);
    return null;
  }

  function score(el) {
    const cs = getComputedStyle(el);
    if (
      cs.display === "none" ||
      cs.visibility === "hidden" ||
      +cs.opacity === 0
    )
      return 0;

    const text = (el.innerText || el.textContent || "").trim();
    if (text.length > 8) return 0; // 長い文字列は×ではない

    const label = [
      el.getAttribute("aria-label"),
      el.getAttribute("title"),
      el.getAttribute("alt"),
    ].join(" ");
    const idcls = `${el.id} ${el.getAttribute("class") || ""}`;

    let s = 0;
    if (CLOSE_TEXT.test(text)) s += 3;
    if (CLOSE_LABEL.test(label)) s += 3;
    if (CLOSE_IDCLS.test(idcls)) s += 2;
    const clickable =
      el.matches("a,button,[role=button],[onclick]") || cs.cursor === "pointer";
    s += clickable ? 1 : -1;
    if (fixedAncestor(el)) s += 1; // 固定表示の中にある → 広告/オーバーレイっぽい
    return s;
  }

  function collectCandidates() {
    const out = [];
    for (const el of document.querySelectorAll("body *")) {
      if (el.closest(`#${NS}`)) continue;
      const r = el.getBoundingClientRect();
      if (r.width < 4 || r.height < 4 || r.width > 64 || r.height > 64)
        continue; // ×は小さい
      const s = score(el);
      if (s >= WEAK) out.push({ el, s });
    }
    // 入れ子の重複を除く（外側のスコアが同等以上なら内側を捨てる）
    return out.filter(
      (c) => !out.some((o) => o !== c && o.el.contains(c.el) && o.s >= c.s),
    );
  }

  function collectAdFrames() {
    const out = [];
    for (const f of document.querySelectorAll("iframe")) {
      const r = f.getBoundingClientRect();
      if (r.width < 50 || r.height < 30) continue;
      let crossOrigin;
      try {
        crossOrigin = !f.contentDocument;
      } catch {
        crossOrigin = true;
      }
      if (crossOrigin) out.push(f); // 別オリジン = 中は触れないので「枠ごと消す」を出す
    }
    return out;
  }

  // ---------- 表示 ----------
  const layer = document.createElement("div");
  layer.id = NS;
  layer.style.cssText = `position:fixed;inset:0;pointer-events:none;z-index:${Z};`;
  document.documentElement.appendChild(layer);

  const items = [];

  // 本物のタップに近いイベント列を送る（SVG要素は .click() を持たないため dispatch で統一）
  function fire(el) {
    const r = el.getBoundingClientRect();
    const opts = {
      bubbles: true,
      cancelable: true,
      view: window,
      clientX: r.left + r.width / 2,
      clientY: r.top + r.height / 2,
    };
    el.dispatchEvent(new PointerEvent("pointerdown", opts));
    el.dispatchEvent(new MouseEvent("mousedown", opts));
    el.dispatchEvent(new PointerEvent("pointerup", opts));
    el.dispatchEvent(new MouseEvent("mouseup", opts));
    el.dispatchEvent(new MouseEvent("click", opts));
  }

  function addCloseMarker(el, strong) {
    const d = document.createElement("div");
    d.style.cssText = [
      "position:fixed",
      "box-sizing:border-box",
      "border:3px solid #ffd400",
      "box-shadow:0 0 0 2px #000",
      strong
        ? "background:rgba(255,212,0,.25);border-radius:50%;pointer-events:auto"
        : "border-radius:6px;pointer-events:none",
    ].join(";");
    if (strong) {
      d.addEventListener("click", (e) => {
        e.preventDefault();
        e.stopPropagation();
        fire(el);
        setTimeout(update, 300);
      });
    }
    layer.appendChild(d);
    items.push({
      node: d,
      place() {
        const r = el.getBoundingClientRect();
        if (!el.isConnected || r.width === 0) {
          d.style.display = "none";
          return;
        }
        d.style.display = "";
        if (strong) {
          const size = Math.max(HIT_SIZE, Math.max(r.width, r.height) + 24);
          Object.assign(d.style, {
            width: `${size}px`,
            height: `${size}px`,
            left: `${r.left + r.width / 2 - size / 2}px`,
            top: `${r.top + r.height / 2 - size / 2}px`,
          });
        } else {
          Object.assign(d.style, {
            width: `${r.width + 8}px`,
            height: `${r.height + 8}px`,
            left: `${r.left - 4}px`,
            top: `${r.top - 4}px`,
          });
        }
      },
    });
  }

  function addFrameRemover(frame) {
    const b = document.createElement("button");
    b.textContent = "枠ごと消す";
    b.style.cssText =
      "position:fixed;pointer-events:auto;font:bold 14px sans-serif;" +
      "padding:8px 12px;border:2px solid #000;border-radius:8px;background:#ffd400;color:#000;";
    b.addEventListener("click", (e) => {
      e.preventDefault();
      e.stopPropagation();
      const target = fixedAncestor(frame) || frame; // 固定表示の広告なら外枠ごと
      target.style.setProperty("display", "none", "important");
      b.remove();
      update();
    });
    layer.appendChild(b);
    items.push({
      node: b,
      place() {
        const r = frame.getBoundingClientRect();
        const hidden =
          !frame.isConnected ||
          r.width === 0 ||
          r.bottom < 0 ||
          r.top > innerHeight;
        b.style.display = hidden ? "none" : "";
        b.style.left = `${Math.max(4, r.right - 110)}px`;
        b.style.top = `${Math.max(4, r.top + 4)}px`;
      },
    });
  }

  function toast(msg) {
    const t = document.createElement("div");
    t.textContent = msg;
    t.style.cssText =
      "position:fixed;left:50%;bottom:24px;transform:translateX(-50%);" +
      "background:#000;color:#fff;font:14px sans-serif;padding:8px 14px;border-radius:999px;";
    layer.appendChild(t);
    setTimeout(() => t.remove(), 2000);
  }

  // ---------- 位置追従 ----------
  let raf = 0;
  function update() {
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(() => items.forEach((it) => it.place()));
  }
  addEventListener("scroll", update, { passive: true, capture: true });
  addEventListener("resize", update);

  // ---------- 実行 ----------
  const cands = collectCandidates();
  cands.forEach((c) => addCloseMarker(c.el, c.s >= STRONG));
  const frames = collectAdFrames();
  frames.forEach(addFrameRemover);
  update();
  toast(
    `×候補 ${cands.length}件 / 広告枠 ${frames.length}件（もう一度実行で解除）`,
  );

  window[NS] = {
    destroy() {
      removeEventListener("scroll", update, { capture: true });
      removeEventListener("resize", update);
      cancelAnimationFrame(raf);
      layer.remove();
      delete window[NS];
    },
  };
})();
