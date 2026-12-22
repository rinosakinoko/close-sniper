// 仕様書「listener hook」の参考実装をそのまま素のJSにした、ハーネス確認用のモックです。
// 本物の hook ができるまで、ページのURLに ?mockhook=1 を付けたときだけ動きます。
// 本物の hook(Chrome拡張 / iOS強化パック)を試すときは付けないでください(二重に当たります)。
//
// 目的: 「listenerだけの×」系のケースに、ちゃんと data-cs-listener が付くかを
//        本体の実装前に確かめられるようにすること。
//
// <head> の中で、ほかのどのスクリプトよりも先に同期で読み込んでください。
(function () {
  if (!/[?&]mockhook=1(&|$)/.test(location.search)) return;

  var ATTR_LISTENER = "data-cs-listener";
  var ATTR_HOOK_ACTIVE = "data-cs-hook";
  var TYPES = {
    click: 1,
    pointerdown: 1,
    pointerup: 1,
    mousedown: 1,
    mouseup: 1,
    touchstart: 1,
    touchend: 1,
  };
  var hooked = new WeakSet();

  function install(win) {
    if (hooked.has(win)) return;
    hooked.add(win);
    win.document.documentElement &&
      win.document.documentElement.setAttribute(ATTR_HOOK_ACTIVE, "mock");

    // ① addEventListener
    var origAdd = win.EventTarget.prototype.addEventListener;
    win.EventTarget.prototype.addEventListener = function (type, listener, options) {
      if (TYPES[type] && this && this.nodeType === 1) this.setAttribute(ATTR_LISTENER, "");
      return origAdd.call(this, type, listener, options);
    };

    // ② onclick setter
    var desc = Object.getOwnPropertyDescriptor(win.HTMLElement.prototype, "onclick");
    Object.defineProperty(win.HTMLElement.prototype, "onclick", {
      configurable: true,
      enumerable: desc.enumerable,
      get: desc.get,
      set: function (v) {
        if (v) this.setAttribute(ATTR_LISTENER, "");
        desc.set.call(this, v);
      },
    });

    // ③ iframe 挿入時に子へ伝播
    var NP = win.Node.prototype;
    ["appendChild", "insertBefore", "replaceChild"].forEach(function (name) {
      var o = NP[name];
      NP[name] = function () {
        var r = o.apply(this, arguments);
        propagate(arguments[0]);
        return r;
      };
    });
    var EP = win.Element.prototype;
    ["append", "prepend", "before", "after", "replaceWith"].forEach(function (name) {
      var o = EP[name];
      if (!o) return;
      EP[name] = function () {
        var r = o.apply(this, arguments);
        for (var i = 0; i < arguments.length; i++) propagate(arguments[i]);
        return r;
      };
    });
  }

  function propagate(node) {
    if (!node || typeof node !== "object" || !("nodeType" in node)) return;
    var frames =
      node.nodeName === "IFRAME"
        ? [node]
        : node.querySelectorAll
          ? node.querySelectorAll("iframe")
          : [];
    for (var i = 0; i < frames.length; i++) {
      try {
        var w = frames[i].contentWindow;
        if (w && w.document) install(w);
      } catch (e) {
        // クロスオリジンは触れない
      }
    }
  }

  install(window);
})();
