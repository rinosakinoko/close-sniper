// ==UserScript==
// @name         CloseSniper frame test
// @namespace    close-sniper
// @version      0.3.0
// @description  iOS Userscripts で iframe 貫通 / hook / document-start / 同一オリジンiframeへのhook伝播を画面上で確認する
// @match        *://*/*
// @run-at       document-start
// @inject-into  auto
// @grant        none
// ==/UserScript==

(() => {
  const KEY = "__cs_frame_test__";
  const isTop = window === window.top;
  const id = Math.random().toString(36).slice(2, 8);
  const startState = document.readyState; // "loading" なら document-start が効いている

  const TYPES = new Set([
    "click",
    "pointerdown",
    "pointerup",
    "mousedown",
    "mouseup",
    "touchstart",
    "touchend",
  ]);
  let selfReg = false;

  // ---- hook 本体:任意の window に addEventListener と DOM 挿入系のパッチを当てる ----
  const hookedWins = new WeakSet();
  const mainStat = { count: 0 };
  const childStats = []; // { count, early } 同一オリジン子フレームごと

  function install(win, stat) {
    if (hookedWins.has(win)) return false;
    hookedWins.add(win);

    const ET = win.EventTarget.prototype;
    const origAdd = ET.addEventListener;
    ET.addEventListener = function (type, listener, options) {
      if (!selfReg && TYPES.has(type) && this && this.nodeType === 1)
        stat.count++;
      return origAdd.call(this, type, listener, options);
    };

    // iframe 挿入の瞬間に同期で子 window へパッチを伝播させる
    const NP = win.Node.prototype;
    for (const name of ["appendChild", "insertBefore", "replaceChild"]) {
      const o = NP[name];
      NP[name] = function (...args) {
        const r = o.apply(this, args);
        onInserted(args[0], true);
        return r;
      };
    }
    const EP = win.Element.prototype;
    for (const name of [
      "append",
      "prepend",
      "before",
      "after",
      "replaceWith",
    ]) {
      const o = EP[name];
      if (!o) continue;
      EP[name] = function (...args) {
        const r = o.apply(this, args);
        for (const a of args)
          if (a && typeof a === "object") onInserted(a, true);
        return r;
      };
    }
    return true;
  }

  function onInserted(node, early) {
    if (!node || (node.nodeType !== 1 && node.nodeType !== 11)) return;
    const frames =
      node.nodeName === "IFRAME"
        ? [node]
        : node.querySelectorAll
          ? node.querySelectorAll("iframe")
          : [];
    for (const f of frames) tryPatchFrame(f, early);
  }

  function tryPatchFrame(f, early) {
    let w = null;
    try {
      w = f.contentWindow;
      if (!w) return;
      void w.document; // クロスオリジンならここで例外
    } catch (_) {
      return;
    }
    const stat = { count: 0, early };
    if (install(w, stat)) childStats.push(stat);
  }

  try {
    install(window, mainStat);
  } catch (_) {}

  // ---- 比較用:MutationObserver による「遅れたパッチ」 ----
  try {
    new MutationObserver((muts) => {
      for (const m of muts) for (const n of m.addedNodes) onInserted(n, false);
    }).observe(document, { childList: true, subtree: true });
  } catch (_) {}

  // ---- 子 iframe の分類 ----
  function inspectChildren() {
    const r = {
      url: 0,
      blank: 0,
      srcdoc: 0,
      accessible: 0,
      accessibleBlank: 0,
      unpatched: 0,
    };
    for (const f of document.querySelectorAll("iframe")) {
      let kind;
      if (f.hasAttribute("srcdoc")) kind = "srcdoc";
      else {
        const s = f.getAttribute("src");
        kind =
          !s || s === "about:blank" || s.startsWith("javascript:")
            ? "blank"
            : "url";
      }
      r[kind]++;

      let w = null;
      try {
        w = f.contentWindow;
        void w.document;
      } catch (_) {
        w = null;
      }
      if (w) {
        r.accessible++;
        if (kind !== "url") r.accessibleBlank++;
        if (!hookedWins.has(w)) r.unpatched++;
      }
    }
    return r;
  }

  function makeReport() {
    const early = childStats.filter((s) => s.early);
    const late = childStats.filter((s) => !s.early);
    const sum = (a) => a.reduce((n, s) => n + s.count, 0);
    return {
      [KEY]: true,
      id,
      href: location.href,
      startState,
      listenerCount: mainStat.count,
      children: inspectChildren(),
      sub: {
        early: early.length,
        earlyL: sum(early),
        late: late.length,
        lateL: sum(late),
      },
      t: Date.now(),
    };
  }

  // ---- 子フレーム: 目印バッジ + top へ定期報告 ---
  // 報告できるかどうかで、iframe内に入ることができるかを確認できる
  if (!isTop) {
    const send = () => {
      try {
        window.top.postMessage(makeReport(), "*");
      } catch (_) {}
    };
    const addBadge = () => {
      if (!document.documentElement) return;
      const b = document.createElement("div");
      b.textContent = `CS✓ ${location.hostname || location.href.slice(0, 12)}`;
      b.style.cssText =
        "all:initial;position:fixed;top:0;left:0;z-index:2147483647;" +
        "background:#e11;color:#fff;font:bold 10px/1.4 monospace;padding:1px 4px;" +
        "pointer-events:none;";
      document.documentElement.appendChild(b);
    };
    send();
    document.addEventListener("DOMContentLoaded", () => {
      addBadge();
      send();
    });
    setInterval(send, 3000);
    return;
  }

  // ---- top: 報告を集めて画面下に表示 ----
  const reports = new Map();
  const STALE_MS = 10000;

  window.addEventListener("message", (e) => {
    const d = e.data;
    if (d && d[KEY]) reports.set(d.id, d);
  });

  let panel,
    collapsed = false;
  function mount() {
    if (panel || !document.body) return;
    const host = document.createElement("div");
    host.style.cssText =
      "all:initial;position:fixed;left:0;right:0;bottom:0;z-index:2147483647;";
    const root = host.attachShadow({ mode: "closed" });
    panel = document.createElement("pre");
    panel.style.cssText =
      "margin:0;max-height:45vh;overflow:auto;background:rgba(0,0,0,.85);color:#fff;" +
      "font:11px/1.45 monospace;padding:8px;white-space:pre-wrap;word-break:break-all;";
    selfReg = true;
    panel.addEventListener("click", () => {
      collapsed = !collapsed;
      render();
    });
    selfReg = false;
    root.appendChild(panel);
    document.body.appendChild(host);
    render();
  }

  const ok = (b) => (b ? "✅" : "❌");
  const hostOf = (h) => {
    try {
      return new URL(h).hostname || h.slice(0, 20);
    } catch {
      return h.slice(0, 20);
    }
  };

  function render() {
    if (!panel) return;
    const now = Date.now();
    for (const [k, r] of reports) if (now - r.t > STALE_MS) reports.delete(k);

    const me = makeReport();
    const frames = [...reports.values()];
    const all = [me, ...frames];
    const topHost = location.hostname;

    const sumC = all.reduce(
      (a, r) => {
        for (const k in a) a[k] += r.children[k];
        return a;
      },
      {
        url: 0,
        blank: 0,
        srcdoc: 0,
        accessible: 0,
        accessibleBlank: 0,
        unpatched: 0,
      },
    );
    const sumS = all.reduce(
      (a, r) => {
        for (const k in a) a[k] += r.sub[k];
        return a;
      },
      { early: 0, earlyL: 0, late: 0, lateL: 0 },
    );
    const cross = frames.filter(
      (r) => hostOf(r.href) !== topHost && !r.href.startsWith("about:"),
    );
    const hooked = frames.filter((r) => r.listenerCount > 0);

    if (collapsed) {
      panel.textContent =
        `[CS test v0.3] 他ドメイン${cross.length} / top hook:${me.listenerCount} / ` +
        `blank挿入時パッチ:${sumS.early}枠 ${sumS.earlyL}件  (タップで展開)`;
      return;
    }

    const lines = [
      "== CloseSniper frame test v0.3 ==  (タップで折りたたみ)",
      `${ok(cross.length > 0)} クロスドメインiframe貫通: ${cross.length}件`,
      `${ok(me.startState === "loading")} document-start: top=${me.startState}`,
      `${ok(me.listenerCount > 0)} hook(top): ${me.listenerCount}件`,
      `ℹ️ hookが効いた子フレーム(スパイ自身): ${hooked.length} / ${frames.length}`,
      "",
      "-- 同一オリジン子iframeへのhook伝播 --",
      `${ok(sumS.earlyL > 0)} 挿入時パッチ(appendChild等): ${sumS.early}枠 / listener ${sumS.earlyL}件`,
      `ℹ️ 遅れたパッチ(MutationObserver): ${sumS.late}枠 / listener ${sumS.lateL}件`,
      `ℹ️ 入れるのに未パッチ: ${sumC.unpatched}枠`,
      `ℹ️ 子iframe合計 url:${sumC.url} blank:${sumC.blank} srcdoc:${sumC.srcdoc} ` +
        `(親から入れる:${sumC.accessible} うちblank/srcdoc:${sumC.accessibleBlank})`,
      "",
      `---- 報告フレーム一覧 (${frames.length}) ----`,
      ...frames.map((r) => {
        const s = r.sub;
        const subTxt =
          s.early + s.late
            ? ` 伝播(早${s.early}:${s.earlyL}件 遅${s.late}:${s.lateL}件)`
            : "";
        return `• ${hostOf(r.href)} start:${r.startState} L:${r.listenerCount}${subTxt}`;
      }),
    ];
    panel.textContent = lines.join("\n");
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", mount);
  } else {
    mount();
  }
  setInterval(render, 2000);
})();
