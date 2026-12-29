var CS = (() => {
  var __defProp = Object.defineProperty;
  var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
  var __getOwnPropNames = Object.getOwnPropertyNames;
  var __hasOwnProp = Object.prototype.hasOwnProperty;
  var __export = (target, all) => {
    for (var name in all)
      __defProp(target, name, { get: all[name], enumerable: true });
  };
  var __copyProps = (to, from, except, desc) => {
    if (from && typeof from === "object" || typeof from === "function") {
      for (let key of __getOwnPropNames(from))
        if (!__hasOwnProp.call(to, key) && key !== except)
          __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
    }
    return to;
  };
  var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

  // src/core/findCloseCandidates/index.ts
  var index_exports = {};
  __export(index_exports, {
    findCloseCandidatesDeep: () => findCloseCandidatesDeep,
    frameOffset: () => frameOffset
  });

  // src/transport/protocol.ts
  var ATTR_CS_AGENT = "data-cs-agent";

  // src/core/findCloseCandidates/frames.ts
  function* walkDocs(root = document, frames = [], maxDepth = 10) {
    yield { doc: root, frames };
    if (frames.length >= maxDepth) return;
    for (const frame of root.querySelectorAll("iframe")) {
      const r = frame.getBoundingClientRect();
      const view = root.defaultView;
      if (!view) continue;
      if (r.width <= 0 || r.height <= 0) continue;
      if (r.bottom < 0 || r.top > view.innerHeight) continue;
      if (r.right < 0 || r.left > view.innerWidth) continue;
      let doc = null;
      try {
        doc = frame.contentDocument;
      } catch {
      }
      if (doc && !doc.documentElement.hasAttribute(ATTR_CS_AGENT))
        yield* walkDocs(doc, [...frames, frame], maxDepth);
    }
  }
  function frameOffset(frames) {
    let x = 0;
    let y = 0;
    for (const f of frames) {
      const view = f.ownerDocument.defaultView;
      if (!view || !f.isConnected) return null;
      const r = f.getBoundingClientRect();
      const cs = view.getComputedStyle(f);
      x += r.left + f.clientLeft + parseFloat(cs.paddingLeft);
      y += r.top + f.clientTop + parseFloat(cs.paddingTop);
    }
    return { x, y };
  }

  // src/core/findCloseCandidates/rules.ts
  var CLOSE_LABEL_EXACT = /^(close|dismiss|閉じる|とじる|消す|skip|スキップ)$/i;
  var CLOSE_LABEL_PARTIAL = /(close|dismiss|閉じる|とじる|消す|skip|スキップ)/i;
  var CLOSE_TEXT = /^(×|✕|✖|╳|x|⊗|close|☒|閉じる|とじる|skip|スキップ|消す|非表示)$/i;
  var CLOSE_TEXT_PARTIAL = /(close|閉じる|とじる|skip|スキップ|消す|非表示)/i;
  var CLOSE_IDCLS = /(close|dismiss|btn-x(?![a-z])|icon-x(?![a-z])|btn-close|icon-close)/i;
  var CLOSE_IDCLS_NG = /(disclos|enclos|closet)/i;
  var CORNER_THRESHOLD = 20;
  var FRAME_AREA_RATIO = 4;
  var CLOSE_IMG_NAME = /(close|batsu|x[_-]?(btn|button|icon)|[/_-]x[_.-])/i;
  var scoreRules = [
    {
      score: 50,
      reason: "CLOSE_LABEL\u5B8C\u5168\u4E00\u81F4",
      isKeyRule: true,
      condition: (ctx) => ctx.labels.some((l) => CLOSE_LABEL_EXACT.test(l))
    },
    {
      score: 40,
      reason: "CLOSE_LABEL\u90E8\u5206\u4E00\u81F4",
      isKeyRule: true,
      condition: (ctx) => ctx.labels.some(
        (l) => !CLOSE_LABEL_EXACT.test(l) && CLOSE_LABEL_PARTIAL.test(l)
      )
    },
    {
      score: 45,
      reason: "CLOSE_TEXT\u5B8C\u5168\u4E00\u81F4",
      isKeyRule: true,
      condition: (ctx) => CLOSE_TEXT.test(ctx.text)
    },
    {
      score: 45,
      reason: "CLOSE_BEFORE_TEXT\u5B8C\u5168\u4E00\u81F4",
      isKeyRule: true,
      condition: (ctx) => CLOSE_TEXT.test(ctx.beforeText)
    },
    {
      score: 45,
      reason: "CLOSE_AFTER_TEXT\u5B8C\u5168\u4E00\u81F4",
      isKeyRule: true,
      condition: (ctx) => CLOSE_TEXT.test(ctx.afterText)
    },
    {
      score: 40,
      reason: "CLOSE_TEXT\u90E8\u5206\u4E00\u81F4",
      isKeyRule: true,
      condition: (ctx) => !CLOSE_TEXT.test(ctx.text) && CLOSE_TEXT_PARTIAL.test(ctx.text)
    },
    {
      score: 40,
      reason: "CLOSE_BEFORE_TEXT\u90E8\u5206\u4E00\u81F4",
      isKeyRule: true,
      condition: (ctx) => !CLOSE_TEXT.test(ctx.beforeText) && CLOSE_TEXT_PARTIAL.test(ctx.beforeText)
    },
    {
      score: 40,
      reason: "CLOSE_AFTER_TEXT\u90E8\u5206\u4E00\u81F4",
      isKeyRule: true,
      condition: (ctx) => !CLOSE_TEXT.test(ctx.afterText) && CLOSE_TEXT_PARTIAL.test(ctx.afterText)
    },
    {
      score: 45,
      reason: "CLOSE_IDCLS\u5B8C\u5168\u4E00\u81F4\u307E\u305F\u306F\u90E8\u5206\u4E00\u81F4",
      isKeyRule: true,
      condition: (ctx) => ctx.classList.some((cls) => CLOSE_IDCLS.test(cls)) || CLOSE_IDCLS.test(ctx.id)
    },
    {
      score: 40,
      reason: "data-*\u5C5E\u6027\u306Bclose\u7CFB",
      isKeyRule: true,
      condition: (ctx) => {
        for (const attr of ctx.dataAttributes) {
          if (CLOSE_IDCLS.test(ctx.elem.getAttribute(attr) || "")) return true;
        }
        return false;
      }
    },
    {
      score: 40,
      reason: "data\u5C5E\u6027\u540D\u304Cclose\u7CFB",
      isKeyRule: true,
      condition: (ctx) => ctx.dataAttributes.some((attr) => CLOSE_IDCLS.test(attr))
    },
    {
      score: 40,
      reason: "\u80CC\u666F\u753B\u50CFURL\u304B\u3089\u3057\u3066\u753B\u50CF\u540D\u304Cclose\u3063\u307D\u3044",
      isKeyRule: true,
      condition: isBgImgUrlButtonish
    },
    {
      score: 40,
      reason: "before/after\u64EC\u4F3C\u8981\u7D20\u3067 \xD7 \u306E\u5F62\u3092\u3057\u3066\u3044\u308B",
      isKeyRule: true,
      condition: hasBeforeAfterCssX
    },
    {
      score: 35,
      reason: "\u8FD1\u3044\u7956\u5148\u306Eclass\u304Cclose\u7CFB",
      isKeyRule: true,
      condition: (ctx) => {
        let p = ctx.elem.parentElement;
        for (let i = 0; i < 3 && p; i++, p = p.parentElement) {
          if (CLOSE_IDCLS.test(p.getAttribute("class") || "") || CLOSE_IDCLS.test(p.id))
            return true;
        }
        return false;
      }
    },
    {
      score: 30,
      reason: "\u7956\u5148\u306Bposition:fixed/sticky",
      condition: hasFixedAncestor
    },
    {
      score: 20,
      reason: "\u30AF\u30EA\u30C3\u30AF\u53EF\u80FD\u306A\u8981\u7D20",
      condition: (ctx) => ctx.clickable
    },
    {
      score: 15,
      reason: "\u67A0\u306E\u9685\u306B\u914D\u7F6E\u3055\u308C\u3066\u3044\u308B",
      condition: (c) => {
        const frame = findFrame(c.elem, c.rect) ?? new DOMRect(0, 0, c.win.innerWidth, c.win.innerHeight);
        const t = CORNER_THRESHOLD;
        const nearLeft = c.rect.left - frame.left <= t;
        const nearRight = frame.right - c.rect.right <= t;
        const nearTop = c.rect.top - frame.top <= t;
        const nearBottom = frame.bottom - c.rect.bottom <= t;
        return (nearLeft || nearRight) && (nearTop || nearBottom);
      }
    },
    {
      score: -1e3,
      reason: "\u30EA\u30F3\u30AF\u306E\u4E2D\u306B\u3042\u308B",
      condition: isInLinkAnchor
    },
    {
      score: -45,
      reason: "CLOSE_IDCLS_NG\u5B8C\u5168\u4E00\u81F4\u307E\u305F\u306F\u90E8\u5206\u4E00\u81F4",
      condition: (ctx) => ctx.classList.some((cls) => CLOSE_IDCLS_NG.test(cls)) || CLOSE_IDCLS_NG.test(ctx.id)
    },
    {
      score: -20,
      reason: 'CLOSE_TEXT \u306B\u4E00\u81F4\u3059\u308B\u304C\u3001\u8FD1\u304F\u306B <input type="search"> \u3084\u30D5\u30A9\u30FC\u30E0\u304C\u3042\u308B',
      condition: (ctx) => {
        if (!CLOSE_TEXT.test(ctx.text)) return false;
        const searchInput = ctx.elem.closest("form")?.querySelector('input[type="search"]');
        return !!searchInput;
      }
    },
    {
      score: -60,
      reason: "\u5E83\u544A\u306E\u4E2D\u8EAB\uFF08\u753B\u50CF\u30FB\u52D5\u753B\u30FBiframe\uFF09\u3092\u542B\u3093\u3067\u3044\u308B",
      condition: (ctx) => [
        ...ctx.elem.querySelectorAll("img, video, iframe, canvas, picture")
      ].some((m) => {
        const r = m.getBoundingClientRect();
        return r.width > 40 || r.height > 40;
      })
    }
  ];
  function hasFixedAncestor(ctx) {
    const { elem, fixedCache } = ctx;
    const body = elem.ownerDocument.body;
    const visited = [];
    let result = false;
    for (let p = elem.parentElement; p && p !== body; p = p.parentElement) {
      const cached = fixedCache.get(p);
      if (cached !== void 0) {
        result = cached;
        break;
      }
      visited.push(p);
      const pos = ctx.win.getComputedStyle(p).position;
      if (pos === "fixed" || pos === "sticky") {
        result = true;
        break;
      }
    }
    visited.forEach((v) => fixedCache.set(v, result));
    return result;
  }
  function findFrame(elem, rect) {
    const area = rect.width * rect.height;
    for (let p = elem.parentElement; p && p !== elem.ownerDocument.body; p = p.parentElement) {
      const r = p.getBoundingClientRect();
      if (r.width * r.height >= area * FRAME_AREA_RATIO) return r;
    }
    return null;
  }
  function hasBeforeAfterCssX(ctx) {
    const angles = ["::before", "::after"].map((p) => {
      const t = ctx.win.getComputedStyle(ctx.elem, p).transform;
      const m = t.match(/matrix\(([^,]+),\s*([^,]+)/);
      return m ? Math.round(Math.atan2(+m[2], +m[1]) * 180 / Math.PI) : null;
    });
    return angles.includes(45) && (angles.includes(-45) || angles.includes(135));
  }
  function isBgImgUrlButtonish(ctx) {
    const bg = ctx.cs.backgroundImage;
    return CLOSE_IMG_NAME.test(bg);
  }
  function isInLinkAnchor(ctx) {
    const a = ctx.elem.closest("a[href]");
    const href = a?.getAttribute("href")?.trim();
    if (!href || href.startsWith("#") || href.startsWith("javascript:"))
      return false;
    return true;
  }

  // src/core/findCloseCandidates/util.ts
  function getFrameWindow(elem) {
    const win = elem.ownerDocument.defaultView;
    return win || null;
  }

  // src/core/findCloseCandidates/getScore.ts
  var keyRules = scoreRules.filter((r) => r.isKeyRule);
  var subRules = scoreRules.filter((r) => !r.isKeyRule);
  function getScoreAndReason(info, fixedCache, scoreEverything = false) {
    const result = { score: 0, reasons: new Array(), hasKeyRule: false };
    const ctx = buildContext(info.elem, info.cs, info.rect, fixedCache);
    const apply = (rule) => {
      if (rule.condition(ctx)) {
        result.score += rule.score;
        result.reasons.push(`${rule.reason}(${rule.score})`);
        if (rule.isKeyRule) result.hasKeyRule = true;
      }
    };
    keyRules.forEach(apply);
    if (!result.hasKeyRule && !scoreEverything) return result;
    subRules.forEach(apply);
    return result;
  }
  function buildContext(elem, cs, rect, fixedCache) {
    const win = getFrameWindow(elem) ?? window;
    const beforeText = win.getComputedStyle(elem, "::before").content.replace(/^["']|["']$/g, "");
    const afterText = win.getComputedStyle(elem, "::after").content.replace(/^["']|["']$/g, "");
    return {
      win,
      elem,
      cs,
      rect,
      labels: ["aria-label", "title", "alt"].map((a) => elem.getAttribute(a)?.trim()).filter((v) => !!v),
      text: (elem.textContent || "").trim(),
      beforeText,
      afterText,
      clickable: isClickable(elem, cs),
      id: elem.id,
      classList: Array.from(elem.classList),
      fixedCache,
      dataAttributes: Array.from(elem.attributes).map((a) => a.name).filter((n) => n.startsWith("data-"))
    };
  }
  function isClickable(elem, cs) {
    if (cs.display === "none" || cs.visibility === "hidden") return false;
    if (cs.pointerEvents === "none") return false;
    return !isDisabled(elem) && (isNativeClickable(elem) || hasTabIndex(elem) || hasOnClick(elem) || seemsClickable(elem, cs));
  }
  function isDisabled(elem) {
    return elem.getAttribute("aria-disabled") === "true" || elem.hasAttribute("disabled");
  }
  function isNativeClickable(elem) {
    const clickableTags = [
      "A",
      "BUTTON",
      "INPUT",
      "SELECT",
      "TEXTAREA",
      "LABEL",
      "SUMMARY"
    ];
    return clickableTags.includes(elem.tagName);
  }
  function hasTabIndex(elem) {
    return elem.hasAttribute("tabindex");
  }
  function hasOnClick(elem) {
    return elem.nodeType === Node.ELEMENT_NODE && typeof elem.onclick === "function";
  }
  function seemsClickable(elem, cs) {
    return elem.matches("a,button,[role=button],[onclick]") || cs.cursor === "pointer";
  }

  // src/core/findCloseCandidates/preFilter.ts
  var MAX_HEIGHT = 200;
  var MIN_SIZE = 0;
  function preFilter(elem) {
    const win = getFrameWindow(elem);
    if (!win) return null;
    const rect = elem.getBoundingClientRect();
    if (!isProperSize(rect) || !isOnScreen(rect, win)) return null;
    if (isSVGComponent(elem, win)) return null;
    const cs = win.getComputedStyle(elem);
    if (isHidden(cs)) return null;
    return { rect, cs };
  }
  function isOnScreen(rect, win) {
    if (rect.bottom < 0 || rect.top > win.innerHeight) return false;
    if (rect.right < 0 || rect.left > win.innerWidth) return false;
    return true;
  }
  function isProperSize(rect) {
    if (
      /*rect.width >= MAX_WIDTH ||*/
      rect.height >= MAX_HEIGHT
    ) return false;
    if (rect.width <= MIN_SIZE || rect.height <= MIN_SIZE) return false;
    return true;
  }
  function isHidden(cs) {
    return cs.display === "none" || cs.visibility === "hidden" || +cs.opacity === 0;
  }
  function isSVGComponent(elem, win) {
    return elem instanceof win.SVGElement && !(elem instanceof win.SVGSVGElement);
  }

  // src/core/findCloseCandidates/index.ts
  function findCloseCandidatesDeep(root = document) {
    const results = [];
    for (const { doc, frames } of walkDocs(root)) {
      for (const c of findCloseCandidatesInDocument(doc))
        results.push({ ...c, frameOffset: () => frameOffset(frames) });
    }
    return results.sort((a, b) => b.score - a.score);
  }
  var MIN_SCORE = 65;
  function findCloseCandidatesInDocument(root = document) {
    const elems = [...root.querySelectorAll("*")];
    const fixedCache = /* @__PURE__ */ new WeakMap();
    const scored = elems.map((elem) => {
      const filtered = preFilter(elem);
      if (!filtered) return null;
      return { elem, ...filtered };
    }).filter((info) => info !== null).map((info) => ({
      elem: info.elem,
      ...getScoreAndReason(info, fixedCache),
      kind: "element"
    })).filter((c) => c.score >= MIN_SCORE).filter((c) => c.hasKeyRule).sort((a, b) => b.score - a.score);
    const deduped = scored.filter(
      (outer) => !scored.some(
        (inner) => inner !== outer && outer.elem.contains(inner.elem)
      )
    );
    return deduped;
  }
  return __toCommonJS(index_exports);
})();
