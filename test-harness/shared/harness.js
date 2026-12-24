// CloseSniper テストハーネス共通スクリプト
//
// どのオリジンのページでも読み込みます。やっていること:
//   - オリジンの決定と、子フレーム用URLの組み立て(パラメータの引き継ぎ)
//   - ×/おとり/広告本体 が押されたときの記録(クロスオリジンからは postMessage でトップへ)
//   - トップだけ: 結果表・ログ・ツールバーを表示
//
// 注意: ハーネス自身が「閉じるボタンっぽく」見えないように、
//   クラス名・id・data属性・ボタンの文言に close / × / 閉じる / 消す などを使わないこと。
(function () {
  "use strict";

  var MSG_KEY = "__csHarness"; // CloseSniper本体のメッセージと混ざらないための目印
  var qs = new URLSearchParams(location.search);
  var isTop = window === window.top;

  // ---------------------------------------------------------------- origins
  // o0 = トップ, o1 = 広告, o2 = 入れ子用の2つ目の広告オリジン
  // ローカル: ポート+1, +2。デプロイ先: ?ad=https://... &ad2=https://... で指定する。
  function portOrigin(offset) {
    var p = Number(location.port || (location.protocol === "https:" ? 443 : 80));
    return location.protocol + "//" + location.hostname + ":" + (p + offset);
  }
  var ORIGINS = isTop
    ? [
        location.origin,
        qs.get("ad") || portOrigin(1),
        qs.get("ad2") || portOrigin(2),
      ]
    : [
        qs.get("o0") || location.origin,
        qs.get("o1") || location.origin,
        qs.get("o2") || location.origin,
      ];
  var CARRY = ["mockhook", "norefocus"]; // 子フレームへ引き継ぐパラメータ
  // ?norefocus=1 のときは、×が押されてもハーネスがフォーカスをトップへ戻さない
  // (CloseSniper 本体のフォーカス処理だけを確かめたいとき用)
  var REFOCUS = qs.get("norefocus") !== "1";

  /** 子フレーム用のURL。which: 0=トップのオリジン, 1=広告, 2=広告2 */
  function frameUrl(which, pathname, params) {
    var u = new URL(pathname, ORIGINS[which]);
    u.searchParams.set("o0", ORIGINS[0]);
    u.searchParams.set("o1", ORIGINS[1]);
    u.searchParams.set("o2", ORIGINS[2]);
    CARRY.forEach(function (k) {
      if (qs.has(k)) u.searchParams.set(k, qs.get(k));
    });
    Object.keys(params || {}).forEach(function (k) {
      u.searchParams.set(k, params[k]);
    });
    return u.href;
  }

  /** 自分と違うほうの広告オリジン番号(入れ子で交互に切り替える用) */
  function otherAdOrigin() {
    return location.origin === ORIGINS[1] ? 2 : 1;
  }

  // ---------------------------------------------------------------- 記録
  var EXPECT_LABEL = {
    hit: "🎯 検出すべき",
    hook: "🪝 hookがあれば検出",
    miss: "🚫 検出しない",
    limit: "⚠️ 制約・要検討",
  };
  var STATUS_LABEL = {
    pending: "—",
    hit: "✅ ×が押された",
    decoy: "❌ おとりが押された",
    ad: "📢 広告本体が押された",
    gone: "💨 ×が消えた",
  };

  var registry = new Map(); // id → {id,title,expect,where,status,via}
  var logs = [];
  var listeners = []; // registry の変化を通知する先

  function where() {
    return isTop ? "top" : location.origin;
  }

  function send(msg) {
    msg[MSG_KEY] = 1;
    if (isTop) handle(msg, location.origin);
    else window.top.postMessage(msg, "*");
  }

  /** ケースを結果表に登録する。list: [{id,title,expect}] */
  function register(list, at) {
    send({ type: "register", where: at || where(), cases: list });
  }

  /**
   * どうやって押されたか。
   *   スクリプト … isTrusted が false(CloseSniper などが合成したイベント)
   *   キーボード … 本物の入力だが、フォーカスされた要素への Enter / Space で起きた click(detail が 0)
   *   手動       … 本物のマウス・タッチ
   */
  function viaOf(ev) {
    if (!ev) return "";
    if (!ev.isTrusted) return "スクリプト";
    if (ev.type === "click" && ev.detail === 0) return "キーボード";
    return "手動";
  }

  /** 結果を記録する。kind: hit | decoy | ad | gone。ev はそのときのイベント(なくてもよい) */
  function report(id, kind, ev, at) {
    send({
      type: "result",
      id: id,
      kind: kind,
      via: viaOf(ev),
      where: at || where(),
    });
  }

  function handle(msg, origin, source) {
    if (!isTop) return;
    if (msg.type === "register") {
      msg.cases.forEach(function (c) {
        var prev = registry.get(c.id);
        // トップの見出し(data-frame)で先に登録されていれば、タイトルと期待値はそちらを優先する
        registry.set(c.id, {
          id: c.id,
          title: prev && prev.title ? prev.title : c.title,
          expect: prev && prev.expect ? prev.expect : c.expect,
          where: msg.where || origin,
          status: prev ? prev.status : "pending",
          via: prev ? prev.via : "",
        });
      });
    } else if (msg.type === "result") {
      var r = registry.get(msg.id) || {
        id: msg.id,
        title: "(未登録)",
        expect: "limit",
        where: msg.where || origin,
      };
      r.status = msg.kind;
      r.via = msg.via;
      if (msg.kind === "hit" && source && source !== window) releaseFocusFrom(source);
      registry.set(msg.id, r);
      logs.unshift({
        t: new Date().toLocaleTimeString(),
        id: msg.id,
        kind: msg.kind,
        via: msg.via,
        where: msg.where || origin,
      });
    }
    listeners.forEach(function (fn) {
      fn();
    });
  }

  window.addEventListener("message", function (ev) {
    var d = ev.data;
    if (!d || typeof d !== "object" || !d[MSG_KEY]) return;
    if (d.type === "cmd") return runCmd(d, ev);
    handle(d, ev.origin, ev.source);
  });

  /** フレーム(source)の中の×が押されたとき、フォーカスがそのフレームの中にあればトップへ戻す */
  function releaseFocusFrom(source) {
    if (!REFOCUS) return;
    setTimeout(function () {
      var a = document.activeElement;
      if (!a || a.tagName !== "IFRAME") return;
      var w = source;
      for (var i = 0; w && i < 10; i++) {
        if (w === a.contentWindow) return focusTop();
        if (w === w.parent) break;
        w = w.parent;
      }
    }, 0);
  }

  // ---------------------------------------------------------------- ケースの判定
  /** 要素が属するケースのid。about:blank の中なら親フレームの要素までさかのぼる */
  function caseOf(el) {
    var node = el;
    while (node) {
      var c = node.closest && node.closest("[data-case]");
      if (c) return c;
      var win = node.ownerDocument && node.ownerDocument.defaultView;
      try {
        node = win && win.frameElement;
      } catch (e) {
        node = null;
      }
    }
    return null;
  }

  function hit(el, ev) {
    var c = caseOf(el);
    if (!c) return;
    c.classList.add("is-done");
    report(c.getAttribute("data-case"), "hit", ev, whereOf(el));
    // 本物の広告は閉じたら消える。about:blank / srcdoc の中なら、中の文書も見えなくする
    // (iframe を visibility:hidden にしても、中の要素の computed style は visible のままなので)
    var doc = el.ownerDocument;
    while (doc && doc !== c.ownerDocument) {
      if (doc.body) doc.body.classList.add("is-done");
      try {
        doc = doc.defaultView.frameElement.ownerDocument;
      } catch (e) {
        break;
      }
    }
    // さらに inert にして、キーボードで二度押しされないようにする
    setTimeout(function () {
      setInert(c, true);
      // 閉じた広告の iframe にフォーカスが残っていたらトップへ戻す
      // (本物の広告は枠ごと消えるので、フォーカスはトップに戻る)
      if (REFOCUS && isTop && c.ownerDocument === document && c.contains(document.activeElement)) focusTop();
    }, 0);
  }
  function decoy(el, ev) {
    var c = caseOf(el);
    if (!c) return;
    c.classList.add("is-miss");
    report(c.getAttribute("data-case"), "decoy", ev, whereOf(el));
  }
  function adBody(el, ev) {
    var c = caseOf(el);
    if (!c) return;
    c.classList.add("is-adclick");
    report(c.getAttribute("data-case"), "ad", ev, whereOf(el));
  }

  /** ケースの中身(見出し .h-cap 以外)を inert にする / 戻す */
  function setInert(c, on) {
    Array.prototype.forEach.call(c.children, function (ch) {
      if (ch.classList.contains("h-cap")) return;
      ch.inert = on;
    });
  }

  /** ケースを未操作の状態に戻す(再表示するケース用) */
  function reset(c) {
    c.classList.remove("is-done", "is-miss", "is-adclick");
    setInert(c, false);
  }

  function whereOf(el) {
    var w = where();
    var doc = el.ownerDocument;
    if (doc && doc !== document) {
      var f = null;
      try {
        f = doc.defaultView.frameElement;
      } catch (e) {}
      w += f && f.hasAttribute("srcdoc") ? " › srcdoc" : f && f.getAttribute("src") ? " › 同一オリジン子フレーム" : " › about:blank";
    }
    return w;
  }

  /**
   * イベント委譲で配線する(要素にlistenerを付けないので、hookの印は付かない)。
   *   data-hx  … ×(押されたら成功)
   *   data-hd  … おとり(押されたら誤クリック)
   *   data-ha  … 広告本体
   */
  function wireDoc(doc) {
    if (doc.__harnessWired) return;
    doc.__harnessWired = true;
    // ハーネスのボタン(.h-btn)は押してもフォーカスを取らない。
    // 取ると、そのあとの Enter でボタンがもう一度押されてしまうため
    doc.addEventListener("mousedown", function (ev) {
      if (ev.target && ev.target.closest && ev.target.closest(".h-btn")) ev.preventDefault();
    });
    doc.addEventListener("click", function (ev) {
      var t = ev.target;
      if (!t || !t.closest) return;
      var x = t.closest("[data-hx]");
      var d = t.closest("[data-hd]");
      var a = t.closest("[data-ha]");
      if (x) hit(x, ev);
      else if (d) {
        ev.preventDefault();
        decoy(d, ev);
      } else if (a) {
        ev.preventDefault();
        adBody(a, ev);
      }
    });
  }

  /**
   * ページ内の [data-case] / [data-frame] を見出し(.h-cap)付きで登録する。
   * data-frame はフレームの中から報告が来る舞台。読み込まれなければ「未読込」のまま残る
   */
  function scan(doc, at) {
    var list = [];
    var frames = [];
    doc.querySelectorAll("[data-case][data-expect], [data-frame][data-expect]").forEach(function (el) {
      var cap = el.querySelector(".h-cap");
      var title = "";
      if (cap) {
        var c = cap.cloneNode(true);
        c.querySelectorAll("b, .h-exp, .h-btn").forEach(function (n) {
          n.remove();
        });
        title = c.textContent.trim();
      }
      var item = {
        id: el.getAttribute("data-case") || el.getAttribute("data-frame"),
        expect: el.getAttribute("data-expect"),
        title: title,
      };
      (el.hasAttribute("data-case") ? list : frames).push(item);
    });
    register(list, at);
    // フレームからの登録が先に届いていても上書きしない
    frames = frames.filter(function (f) {
      return !registry.has(f.id);
    });
    if (frames.length) register(frames, "(フレーム未読込)");
  }

  // ---------------------------------------------------------------- about:blank
  /** about:blank iframe に document.write で中身を流し込み、委譲の配線をする */
  function writeBlank(iframe, html) {
    var doc = iframe.contentDocument;
    doc.open();
    doc.write(
      "<!doctype html><html><head><meta charset='utf-8'>" +
        "<link rel='stylesheet' href='" +
        new URL("/shared/harness.css", location.href).href +
        "'></head><body class='h-framebody'>" +
        html +
        "</body></html>",
    );
    doc.close();
    wireDoc(doc);
    applyListenerViz(doc);
    return doc;
  }

  // ---------------------------------------------------------------- listener 可視化
  var vizOn = false;
  function applyListenerViz(doc) {
    var s = doc.getElementById("h-viz");
    if (vizOn && !s && doc.head) {
      s = doc.createElement("style");
      s.id = "h-viz";
      s.textContent =
        "[data-cs-listener]{outline:2px dashed #e0f !important;outline-offset:1px}" +
        "[onclick]{outline:2px dotted #0af !important;outline-offset:1px}";
      doc.head.appendChild(s);
    } else if (!vizOn && s) s.remove();
    doc.querySelectorAll("iframe").forEach(function (f) {
      try {
        if (f.contentDocument) applyListenerViz(f.contentDocument);
      } catch (e) {}
    });
  }
  function broadcast(cmd) {
    cmd[MSG_KEY] = 1;
    cmd.type = "cmd";
    document.querySelectorAll("iframe").forEach(function (f) {
      try {
        f.contentWindow.postMessage(cmd, "*");
      } catch (e) {}
    });
  }
  function runCmd(d) {
    if (d.cmd === "viz") {
      vizOn = !!d.on;
      applyListenerViz(document);
      broadcast({ cmd: "viz", on: vizOn });
    }
  }
  function setViz(on) {
    runCmd({ cmd: "viz", on: on });
  }

  // ---------------------------------------------------------------- トップのUI
  function el(tag, attrs, text) {
    var e = document.createElement(tag);
    Object.keys(attrs || {}).forEach(function (k) {
      e.setAttribute(k, attrs[k]);
    });
    if (text != null) e.textContent = text;
    return e;
  }

  function hookState() {
    var v = document.documentElement.getAttribute("data-cs-hook");
    var n = document.querySelectorAll("[data-cs-listener]").length;
    return (v ? "hook: ON (" + v + ")" : "hook: OFF") + " / data-cs-listener: " + n + "個(トップ)";
  }

  function loadScript(src) {
    var s = document.createElement("script");
    s.src = src + (src.indexOf("?") < 0 ? "?" : "&") + "t=" + Date.now();
    s.onerror = function () {
      alert(src + " を読み込めませんでした。serve.mjs で起動していますか?");
    };
    document.body.appendChild(s);
  }

  /** ツールバーと結果表を container の中に作る */
  function mountPanel(container, actions) {
    var bar = el("div", { class: "h-bar", "data-harness-ui": "" });
    var state = el("span", { class: "h-state" }, hookState());
    var btns = [
      ["Lite版を起動", function () { loadScript("/__cs/lite.js"); }],
      ["Quick版を起動", function () { loadScript("/__cs/quick.js"); }],
      ["listener可視化", function (b) {
        setViz(!vizOn);
        b.setAttribute("aria-pressed", String(vizOn));
        state.textContent = hookState();
      }],
    ].concat(actions || []).concat([
      ["結果をCSVでコピー", function () { copyCsv(); }],
      ["最初から", function () { location.reload(); }],
    ]);
    btns.forEach(function (b) {
      var button = el("button", { type: "button", class: "h-btn" }, b[0]);
      button.addEventListener("click", function () {
        b[1](button);
      });
      bar.appendChild(button);
    });
    bar.appendChild(state);

    // キー入力がどこへ行くかの表示。iframe の中にフォーカスがあると、
    // トップの window で待っているキー操作(CloseSniper のショートカット)は届かない
    var focusBox = el("p", { class: "h-focus", "data-harness-ui": "" });
    var focusText = el("span");
    var focusBtn = el("button", { type: "button", class: "h-btn" }, "フォーカスをトップに戻す");
    focusBtn.addEventListener("click", function () {
      focusTop();
      updateFocus();
    });
    focusBox.appendChild(focusText);
    focusBox.appendChild(focusBtn);
    function updateFocus() {
      var a = document.activeElement;
      var warn = false;
      var text;
      if (a && a.tagName === "IFRAME") {
        var owner = a.closest("[data-case], [data-frame]");
        var id = owner ? owner.getAttribute("data-case") || owner.getAttribute("data-frame") : a.title || "?";
        text = "⚠️ キー入力は iframe(" + id + ")の中へ行きます。トップのキー操作は届きません";
        warn = true;
      } else if (!document.hasFocus()) {
        text = "キー入力: ページの外(ほかのウィンドウや DevTools)";
      } else {
        text = "キー入力: トップ(" + (a && a !== document.body ? a.tagName.toLowerCase() : "body") + ")";
      }
      if (focusText.textContent !== text) focusText.textContent = text;
      focusBox.classList.toggle("is-warn", warn);
      focusBtn.hidden = !warn;
    }
    window.addEventListener("focus", updateFocus);
    window.addEventListener("blur", function () {
      setTimeout(updateFocus, 0);
    });
    document.addEventListener("focusin", updateFocus);
    setInterval(updateFocus, 500);

    var origins = el(
      "p",
      { class: "h-origins" },
      "オリジン: トップ " + ORIGINS[0] + " / 広告 " + ORIGINS[1] + " / 広告2 " + ORIGINS[2] +
        (qs.has("mockhook") ? " / mockhook有効" : ""),
    );

    var details = el("details", { class: "h-results", open: "" });
    details.appendChild(el("summary", null, "結果"));
    var summary = el("p", { class: "h-sum" });
    var table = el("table");
    table.innerHTML =
      "<thead><tr><th>id</th><th>ケース</th><th>期待</th><th>結果</th><th>操作</th><th>場所</th></tr></thead><tbody></tbody>";
    var logBox = el("ol", { class: "h-log", reversed: "" });
    details.appendChild(summary);
    details.appendChild(table);
    details.appendChild(el("p", { class: "h-subhead" }, "ログ(新しい順)"));
    details.appendChild(logBox);

    container.appendChild(bar);
    container.appendChild(focusBox);
    container.appendChild(origins);
    container.appendChild(details);

    function render() {
      var rows = Array.from(registry.values()).sort(function (a, b) {
        return a.id.localeCompare(b.id, "en", { numeric: true });
      });
      var tbody = table.tBodies[0];
      tbody.textContent = "";
      var cnt = { pending: 0, hit: 0, decoy: 0, ad: 0, gone: 0 };
      rows.forEach(function (r) {
        cnt[r.status] = (cnt[r.status] || 0) + 1;
        var tr = el("tr", { class: "st-" + r.status + " ex-" + r.expect });
        [r.id, r.title, EXPECT_LABEL[r.expect] || r.expect, STATUS_LABEL[r.status] || r.status, r.via || "", r.where]
          .forEach(function (v) {
            tr.appendChild(el("td", null, v));
          });
        tbody.appendChild(tr);
      });
      summary.textContent =
        "登録 " + rows.length + "件 / ×成功 " + cnt.hit + " / おとり " + cnt.decoy +
        " / 広告本体 " + cnt.ad + " / 未操作 " + cnt.pending;
      logBox.textContent = "";
      logs.slice(0, 50).forEach(function (l) {
        logBox.appendChild(
          el("li", { class: "st-" + l.kind }, l.t + "  " + l.id + "  " + (STATUS_LABEL[l.kind] || l.kind) +
            (l.via ? "(" + l.via + ")" : "") + "  @" + l.where),
        );
      });
      state.textContent = hookState();
      updateFocus();
    }
    listeners.push(render);
    render();
  }

  /** iframe の中にあるフォーカスをトップの文書へ戻す */
  function focusTop() {
    var a = document.activeElement;
    if (a && a.blur) a.blur();
    var tmp = el("span", { tabindex: "-1", style: "position:fixed;top:0;left:0;outline:none" });
    document.body.appendChild(tmp);
    tmp.focus({ preventScroll: true });
    tmp.remove();
    window.focus();
  }

  function copyCsv() {
    var lines = [["id", "title", "expect", "status", "via", "where"].join(",")];
    registry.forEach(function (r) {
      lines.push(
        [r.id, r.title, r.expect, r.status, r.via || "", r.where]
          .map(function (v) {
            return '"' + String(v).replace(/"/g, '""') + '"';
          })
          .join(","),
      );
    });
    var text = lines.join("\n");
    if (navigator.clipboard) navigator.clipboard.writeText(text).then(
      function () { alert("コピーしました(" + registry.size + "件)"); },
      function () { prompt("コピーしてください", text); },
    );
    else prompt("コピーしてください", text);
  }

  // ---------------------------------------------------------------- 公開
  window.Harness = {
    isTop: isTop,
    ORIGINS: ORIGINS,
    params: qs,
    frameUrl: frameUrl,
    otherAdOrigin: otherAdOrigin,
    register: register,
    report: report,
    scan: scan,
    wireDoc: wireDoc,
    writeBlank: writeBlank,
    hit: hit,
    decoy: decoy,
    reset: reset,
    focusTop: focusTop,
    adBody: adBody,
    caseOf: caseOf,
    mountPanel: mountPanel,
    applyListenerViz: applyListenerViz,
  };

  wireDoc(document);
})();
