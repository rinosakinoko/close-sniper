// ==UserScript==
// @name          CloseSniper [DEBUG]
// @namespace     https://github.com/rinosakinoko/close-sniper
// @version       0.2.0
// @description   ポップアップ広告の閉じるボタンを秒で見つけて、正確に撃ち抜きます。広告の閉じるボタンを探すのに時間をかける必要はありません。小さすぎて誤タップしてしまう閉じるボタンにイライラする必要もありません。
// @author        rinosakinoko
// @license       MIT
// @homepageURL   https://github.com/rinosakinoko/close-sniper
// @supportURL    https://github.com/rinosakinoko/close-sniper/issues
// @match         *://*/*
// @run-at        document-start
// @inject-into   content
// @grant         none
// ==/UserScript==
/*! [DEBUG MODE] CloseSniper Elite (iOS Userscripts) v0.2.0 | MIT License | (c) 2027 rinosakinoko | https://github.com/rinosakinoko/close-sniper */
(() => {
  // src/transport/protocol.ts
  var ATTR_CS_AGENT = "data-cs-agent";
  var WIRE_NAMESPACE = "close-sniper";
  var PROTOCOL_VERSION = 1;
  function isWireMessage(data) {
    if (typeof data !== "object" || data === null) return false;
    if (!("namespace" in data && "ver" in data && "dir" in data)) {
      return false;
    }
    return data.namespace === WIRE_NAMESPACE && data.ver === PROTOCOL_VERSION && (data.dir === "down" || data.dir === "up");
  }

  // src/utils/randomId.ts
  function createRandomId() {
    const bytes = new Uint8Array(16);
    crypto.getRandomValues(bytes);
    return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
  }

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

  // src/core/findCloseCandidates/rule.svg.ts
  var SVG_NS = "http://www.w3.org/2000/svg";
  var SAMPLES = 40;
  var MAX_SHAPES = 6;
  var MAX_DATA_SVG_LENGTH = 5e3;
  function looksLikeX(svg) {
    const shapes = svg.querySelectorAll(
      "path, line, polyline, polygon"
    );
    if (shapes.length === 0 || shapes.length > MAX_SHAPES) return false;
    const points = [];
    for (const shape of shapes) {
      const { fill, stroke } = getComputedStyle(shape);
      if (fill === "none" && stroke === "none") continue;
      const matrix = shape.getCTM();
      if (!matrix) continue;
      for (const point of samplePoints(shape)) {
        const { x, y } = point.matrixTransform(matrix);
        points.push({ x, y });
      }
    }
    return pointsLookLikeX(points);
  }
  function dataSvgLooksLikeX(value) {
    const source = decodeDataSvg(value);
    if (!source) return false;
    const tags = [...source.matchAll(/<(path|line|polyline|polygon)\b([^>]*)>/g)];
    if (tags.length > MAX_SHAPES) return false;
    const points = [];
    for (const [, tag = "", attrText = ""] of tags) {
      if (/fill\s*=\s*["']none/.test(attrText) && !source.includes("stroke")) {
        continue;
      }
      const shape = document.createElementNS(SVG_NS, tag);
      if (!(shape instanceof SVGGeometryElement)) continue;
      copyShapeAttributes(attrText, shape);
      points.push(...samplePoints(shape));
    }
    return pointsLookLikeX(points);
  }
  function samplePoints(shape) {
    const length = shape.getTotalLength();
    if (length === 0) return [];
    return Array.from(
      { length: SAMPLES + 1 },
      (_, i) => shape.getPointAtLength(length * i / SAMPLES)
    );
  }
  function pointsLookLikeX(points) {
    if (points.length === 0) return false;
    const xs = points.map((p) => p.x);
    const ys = points.map((p) => p.y);
    const left = Math.min(...xs);
    const top = Math.min(...ys);
    const width = Math.max(...xs) - left;
    const height = Math.max(...ys) - top;
    if (width === 0 || height === 0) return false;
    const ratio = width / height;
    if (ratio < 0.75 || ratio > 1.33) return false;
    let nearDiagonal = 0;
    let passesCenter = false;
    const corners = /* @__PURE__ */ new Set();
    for (const p of points) {
      const u = (p.x - left) / width;
      const v = (p.y - top) / height;
      if (Math.min(Math.abs(u - v), Math.abs(u + v - 1)) < 0.22) nearDiagonal++;
      if (Math.abs(u - 0.5) < 0.15 && Math.abs(v - 0.5) < 0.15) {
        passesCenter = true;
      }
      if ((u < 0.25 || u > 0.75) && (v < 0.25 || v > 0.75)) {
        corners.add(`${u > 0.5 ? "\u53F3" : "\u5DE6"}${v > 0.5 ? "\u4E0B" : "\u4E0A"}`);
      }
    }
    return nearDiagonal / points.length > 0.95 && passesCenter && corners.size === 4;
  }
  function copyShapeAttributes(attrText, shape) {
    const attributes = attrText.matchAll(
      /\b(d|points|x1|y1|x2|y2)\s*=\s*(["'])(.*?)\2/gs
    );
    for (const [, name = "", , text = ""] of attributes) {
      shape.setAttribute(name, text);
    }
  }
  function decodeDataSvg(value) {
    const match = /data:image\/svg\+xml([^,]*),(.*)/is.exec(value);
    if (!match) return null;
    const [, meta = "", body = ""] = match;
    if (body.length > MAX_DATA_SVG_LENGTH) return null;
    try {
      if (/;base64/i.test(meta)) {
        return atob(body.replace(/["')\s]+$/, ""));
      }
      return decodeURIComponent(body).replaceAll('\\"', '"');
    } catch {
      return null;
    }
  }

  // src/core/findCloseCandidates/rules.ts
  var CLOSE_LABEL_EXACT = /^(close|dismiss|閉じる|とじる|消す|skip|スキップ)$/i;
  var CLOSE_TEXT = /^(×|✕|✖|╳|x|⊗|close|☒|閉じる|とじる|skip|スキップ|消す|非表示)$/i;
  var CLOSE_LABEL_PARTIAL = /(^|[^\w-])(close|dismiss|skip)(?![\w-])|閉じる|とじる|消す|スキップ/i;
  var CLOSE_TEXT_PARTIAL = /(^|[^\w-])(close|skip)(?![\w-])|閉じる|とじる|スキップ|消す|非表示/i;
  var MAX_PARTIAL_LENGTH = 30;
  var CLOSE_IDCLS = /(close|dismiss|btn-x(?![a-z])|icon-x(?![a-z])|btn-close|icon-close)/i;
  var CLOSE_IDCLS_NG = /[Dd]isclos|[Ee]nclos|[Cc]losets?(?![a-z])/g;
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
      condition: (ctx) => ctx.text.length <= MAX_PARTIAL_LENGTH && !CLOSE_TEXT.test(ctx.text) && CLOSE_TEXT_PARTIAL.test(ctx.text)
    },
    {
      score: 40,
      reason: "CLOSE_BEFORE_TEXT\u90E8\u5206\u4E00\u81F4",
      isKeyRule: true,
      condition: (ctx) => ctx.beforeText.length <= MAX_PARTIAL_LENGTH && !CLOSE_TEXT.test(ctx.beforeText) && CLOSE_TEXT_PARTIAL.test(ctx.beforeText)
    },
    {
      score: 40,
      reason: "CLOSE_AFTER_TEXT\u90E8\u5206\u4E00\u81F4",
      isKeyRule: true,
      condition: (ctx) => ctx.afterText.length <= MAX_PARTIAL_LENGTH && !CLOSE_TEXT.test(ctx.afterText) && CLOSE_TEXT_PARTIAL.test(ctx.afterText)
    },
    {
      score: 45,
      reason: "CLOSE_IDCLS\u5B8C\u5168\u4E00\u81F4\u307E\u305F\u306F\u90E8\u5206\u4E00\u81F4",
      isKeyRule: true,
      condition: (ctx) => ctx.classList.some((cls) => hasCloseWord(cls)) || hasCloseWord(ctx.id)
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
      score: 40,
      reason: "SVG\u304C\xD7\u306E\u5F62",
      isKeyRule: true,
      condition: (ctx) => ctx.elem instanceof ctx.win.SVGSVGElement && ctx.rect.width <= 60 && looksLikeX(ctx.elem)
    },
    {
      score: 40,
      reason: "\u80CC\u666F\u30FB\u753B\u50CF\u306ESVG\u304C\xD7\u306E\u5F62",
      isKeyRule: true,
      condition: (ctx) => {
        if (ctx.rect.width > 60) return false;
        const images = [
          ctx.cs.backgroundImage,
          ctx.win.getComputedStyle(ctx.elem, "::before").backgroundImage,
          ctx.win.getComputedStyle(ctx.elem, "::after").backgroundImage
        ];
        if (ctx.elem instanceof ctx.win.HTMLImageElement) {
          images.push(ctx.elem.src);
        }
        return images.some(dataSvgLooksLikeX);
      }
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
    },
    {
      score: -100,
      reason: "SNS\u95A2\u9023\u306Eclass/id \uFF08\u4E3B\u306Bx.com\u3078\u306E\u30EA\u30F3\u30AF\u5BFE\u7B56\uFF09",
      condition: (ctx) => {
        const xLikeIdCls = /(sns|social|share)/i;
        return ctx.classList.some((cls) => xLikeIdCls.test(cls)) || xLikeIdCls.test(ctx.id);
      }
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
    if (!a) return false;
    const href = a.getAttribute("href")?.trim();
    if (!href) return false;
    if (/^#(!|close)?$/i.test(href)) return false;
    if (href.startsWith("javascript:")) return false;
    return true;
  }
  function hasCloseWord(value) {
    return CLOSE_IDCLS.test(value.replace(CLOSE_IDCLS_NG, ""));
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
    const value = elem.getAttribute("tabindex");
    return value !== null && Number(value) >= 0;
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
    if (isMathTag(elem)) return null;
    const rect = elem.getBoundingClientRect();
    if (!isProperSize(rect) || !isOnScreen(rect, win)) return null;
    if (isSVGComponent(elem, win)) return null;
    const cs = win.getComputedStyle(elem);
    if (!isVisible(elem, cs)) return null;
    return { rect, cs };
  }
  function isMathTag(elem) {
    const MATH_SELECTOR = "mjx-container, .MathJax, .katex, math";
    return !!elem.closest(MATH_SELECTOR);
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
  function isVisible(elem, cs) {
    if (typeof elem.checkVisibility === "function") {
      return elem.checkVisibility({
        opacityProperty: true,
        visibilityProperty: true,
        contentVisibilityAuto: true
      });
    }
    return cs.display !== "none" && cs.visibility !== "hidden" && Number(cs.opacity) !== 0;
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

  // src/core/fire.ts
  function fire(elem) {
    const win = elem.ownerDocument.defaultView;
    if (!win) return false;
    const rect = elem.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return false;
    const x = rect.left + rect.width / 2;
    const y = rect.top + rect.height / 2;
    const W = win;
    const P = W.PointerEvent;
    const M = W.MouseEvent;
    const base = {
      bubbles: true,
      // 親へ伝播するようにする
      cancelable: true,
      // preventDefault()できるようにする
      composed: true,
      // Shadow DOMの外側まで伝播する
      view: win,
      clientX: x,
      // ビューポートの座標
      clientY: y,
      screenX: x + win.screenX,
      // だいたいのモニターの位置
      screenY: y + win.screenY,
      button: 0
      // 左ボタン
    };
    const ptr = {
      ...base,
      pointerId: 1,
      pointerType: "mouse",
      isPrimary: true,
      width: 1,
      height: 1
    };
    const result = click({
      target: elem,
      pointerEventDispatcher: (t, c) => P ? elem.dispatchEvent(new P(t, { ...ptr, ...c })) : true,
      mouseEventDispatcher: (t, c) => elem.dispatchEvent(new M(t, { ...base, ...c })),
      isPointerEventSupported: !!P
    });
    releaseFocusFromIframe();
    return result;
  }
  function click({
    target: elem,
    pointerEventDispatcher: p,
    mouseEventDispatcher: m,
    isPointerEventSupported: P
  }) {
    p("pointerover", { buttons: 0 });
    m("mouseover", { buttons: 0 });
    p("pointermove", { button: -1, buttons: 0 });
    m("mousemove", { buttons: 0 });
    const pointerDownOk = p("pointerdown", { buttons: 1, pressure: 0.5 });
    const mouseDownOk = pointerDownOk ? m("mousedown", { buttons: 1, detail: 1 }) : true;
    if (pointerDownOk && mouseDownOk && "focus" in elem) {
      elem.focus({ preventScroll: true });
    }
    p("pointerup", { buttons: 0, pressure: 0 });
    if (pointerDownOk) m("mouseup", { buttons: 0, detail: 1 });
    const clickInit = { buttons: 0, detail: 1 };
    return P ? p("click", clickInit) : m("click", clickInit);
  }
  function releaseFocusFromIframe() {
    const a = document.activeElement;
    if (!(a instanceof HTMLIFrameElement)) return;
    a.blur();
    const tmp = document.createElement("span");
    tmp.tabIndex = -1;
    tmp.style.cssText = "position:fixed;top:0;left:0;outline:none";
    (document.body ?? document.documentElement).appendChild(tmp);
    tmp.focus({ preventScroll: true });
    tmp.remove();
  }

  // src/ui/svg.ts
  var SVG_NS2 = "http://www.w3.org/2000/svg";
  function createSvgIcon(shapes) {
    const svg = document.createElementNS(SVG_NS2, "svg");
    svg.setAttribute("viewBox", "0 0 32 32");
    svg.setAttribute("aria-hidden", "true");
    for (const { tag, attrs } of shapes) {
      const el = document.createElementNS(SVG_NS2, tag);
      for (const [name, value] of Object.entries(attrs)) {
        el.setAttribute(name, value);
      }
      svg.appendChild(el);
    }
    return svg;
  }
  var line = (start, end, strokeLinecap = "round", className) => ({
    tag: "line",
    // 外側の端から中心(16,16)へ引く。向きが大事
    attrs: {
      class: className,
      x1: start.x,
      y1: start.y,
      x2: end.x,
      y2: end.y,
      "stroke-linecap": strokeLinecap
    }
  });
  var RETICLE = [
    { tag: "circle", attrs: { class: "ring", cx: "16", cy: "16", r: "9" } },
    { tag: "circle", attrs: { class: "ring", cx: "16", cy: "16", r: "4" } },
    line({ x: "16", y: "2" }, { x: "16", y: "12" }, "round", "arm arm-top"),
    line({ x: "16", y: "20" }, { x: "16", y: "30" }, "round", "arm arm-bottom"),
    line({ x: "2", y: "16" }, { x: "12", y: "16" }, "round", "arm arm-left"),
    line({ x: "20", y: "16" }, { x: "30", y: "16" }, "round", "arm arm-right")
  ];
  var CHEVRON_UP = [
    {
      tag: "path",
      attrs: {
        d: "M16 9L24 21H8Z",
        fill: "currentColor",
        "stroke-linejoin": "round"
      }
    }
  ];
  var CHEVRON_DOWN = [
    {
      tag: "path",
      attrs: {
        d: "M16 23L24 11H8Z",
        fill: "currentColor",
        "stroke-linejoin": "round"
      }
    }
  ];
  var EXPLOSION = [
    {
      tag: "path",
      attrs: {
        d: "M13.5 1.7Q16.5 12 19.9 7.3Q19 12 26.7 7Q19.8 14.7 28 16.4Q21.3 17.4 28.8 22.8Q19.3 19 21.4 24.4Q17.8 20.7 17.9 29.4Q15.2 19.4 9.6 25.5Q12.3 19.4 3.4 23.3Q12.5 16.6 3.7 13.6Q12 14 5.6 6.6Q14.1 12.5 13.5 1.7Z",
        fill: "var(--cs-accent)",
        stroke: "none"
      }
    }
  ];

  // src/ui/menu/config.ts
  var MENU_ICON_SIZE = 48;
  var MENU_MARGIN = 8;

  // src/ui/menu/icon.css
  var icon_default = ".menu-icon{--main-color: var(--cs-accent);--sub-color: var(--cs-ink);--menu-icon-size: 48px;width:var(--menu-icon-size);height:var(--menu-icon-size);box-sizing:border-box;position:fixed;padding:2px;border:2px solid var(--main-color);border-radius:50%;background:var(--sub-color);color:var(--main-color);display:grid;place-items:center;pointer-events:auto;opacity:.8;cursor:pointer;touch-action:none;user-select:none;-webkit-user-select:none;-webkit-tap-highlight-color:transparent;box-shadow:0 2px 8px #0000004d;transition:opacity .15s,transform .15s cubic-bezier(.3,1.4,.5,1)}.menu-icon[aria-expanded=true]{border-color:var(--cs-ink-light);color:var(--cs-ink-lighter)}.menu-icon:focus-visible,.menu-icon.dragging{opacity:1;transform:scale(1.1)}@media(hover:hover)and (pointer:fine){.menu-icon:hover{opacity:1;transform:scale(1.1)}}.menu-icon:active{opacity:1;transform:scale(.9)}.menu-icon.dragging{transform:scale(1);cursor:grabbing}.menu-icon.snapping{transition:left .2s ease-out,top .2s ease-out,opacity .15s}.menu-icon[hidden]{display:none}.menu-icon svg{stroke-linecap:round;width:100%;height:100%;fill:none;stroke:currentColor;stroke-width:2}.menu-icon .ring,.menu-icon .arm{transform-origin:16px 16px;transition:transform .25s cubic-bezier(.3,1.4,.5,1),opacity .15s}.menu-icon[aria-expanded=true] .ring{opacity:0;transform:scale(.3)}.menu-icon[aria-expanded=true] .arm{transform:rotate(135deg) translate(var(--dx, 0px),var(--dy, 0px))}.menu-icon .arm-top{--dy: 4px}.menu-icon .arm-bottom{--dy: -4px}.menu-icon .arm-left{--dx: 4px}.menu-icon .arm-right{--dx: -4px}@media(prefers-reduced-motion:reduce){.menu-icon .ring,.menu-icon .arm{transition:none}}\n";

  // src/ui/menu/icon.ts
  var DRAG_THRESHOLD = 6;
  var CNS = {
    button: "menu-icon",
    dragging: "dragging",
    snapping: "snapping"
  };
  var clamp = (v, min, max) => Math.min(Math.max(v, min), max);
  var MenuIcon = class {
    cleanAdjust;
    removeStyles;
    iconBtn;
    ratio = { x: 1, y: 0.75 };
    moveTarget = { left: 0, top: 0 };
    opts;
    start = null;
    dragging = false;
    justDragged = false;
    constructor(opts) {
      this.opts = opts;
      const btn = document.createElement("button");
      {
        btn.type = "button";
        btn.className = CNS.button;
        btn.style.setProperty("--menu-icon-size", `${MENU_ICON_SIZE}px`);
        btn.tabIndex = -1;
        btn.addEventListener("mousedown", (e) => e.preventDefault());
        btn.addEventListener("touchstart", () => {
        }, { passive: true });
        btn.setAttribute("aria-keyshortcuts", "Alt+Shift+X");
        btn.append(createSvgIcon(RETICLE));
      }
      this.removeStyles = addStyles(this.opts.root, icon_default);
      this.iconBtn = btn;
      this.opts.root.append(btn);
      if (this.opts.initial) this.ratio = this.opts.initial;
      this.placeFromRatio();
      this.setDndBehavior();
      this.cleanAdjust = this.setAdjustOnResize();
    }
    setVisible(visible) {
      this.iconBtn.hidden = !visible;
    }
    destroy() {
      this.cleanAdjust();
      this.removeStyles();
      this.iconBtn.remove();
    }
    range() {
      return {
        maxX: window.innerWidth - MENU_ICON_SIZE - MENU_MARGIN,
        maxY: window.innerHeight - MENU_ICON_SIZE - MENU_MARGIN
      };
    }
    placeFromPx(left, top) {
      const { maxX, maxY } = this.range();
      this.moveTarget = {
        left: clamp(left, MENU_MARGIN, maxX),
        top: clamp(top, MENU_MARGIN, maxY)
      };
      this.iconBtn.style.left = `${this.moveTarget.left}px`;
      this.iconBtn.style.top = `${this.moveTarget.top}px`;
    }
    setOpen(open) {
      this.iconBtn.setAttribute("aria-expanded", String(open));
      this.iconBtn.setAttribute(
        "aria-label",
        open ? "CloseSniper\u3092\u7D42\u4E86\u3059\u308B" : "\u5E83\u544A\u306E\u9589\u3058\u308B\u30DC\u30BF\u30F3\u3092\u63A2\u3059"
      );
    }
    getCenter() {
      return {
        x: this.moveTarget.left + MENU_ICON_SIZE / 2,
        y: this.moveTarget.top + MENU_ICON_SIZE / 2
      };
    }
    /** 割合からpxを算出して位置を変更 */
    placeFromRatio() {
      const { maxX, maxY } = this.range();
      this.placeFromPx(
        MENU_MARGIN + this.ratio.x * (maxX - MENU_MARGIN),
        MENU_MARGIN + this.ratio.y * (maxY - MENU_MARGIN)
      );
    }
    setDndBehavior() {
      const onPointerDown = (e) => {
        if (e.button !== 0) return;
        this.justDragged = false;
        this.iconBtn.setPointerCapture(e.pointerId);
        this.start = {
          px: e.clientX,
          py: e.clientY,
          left: this.moveTarget.left,
          top: this.moveTarget.top
        };
        this.dragging = false;
      };
      const onPointerMove = (e) => {
        if (!this.start) return;
        const dx = e.clientX - this.start.px;
        const dy = e.clientY - this.start.py;
        if (!this.dragging) {
          if (Math.hypot(dx, dy) < DRAG_THRESHOLD) return;
          this.dragging = true;
          this.iconBtn.classList.add(CNS.dragging);
          this.opts.onDragStart?.();
        }
        this.placeFromPx(this.start.left + dx, this.start.top + dy);
      };
      const endDrag = (e) => {
        if (!this.start) return;
        if (this.iconBtn.hasPointerCapture(e.pointerId))
          this.iconBtn.releasePointerCapture(e.pointerId);
        this.start = null;
        if (!this.dragging) return;
        this.dragging = false;
        this.justDragged = true;
        this.iconBtn.classList.remove(CNS.dragging);
        {
          const { maxX, maxY } = this.range();
          const { left, top } = this.moveTarget;
          const toLeft = left + MENU_ICON_SIZE / 2 < window.innerWidth / 2;
          this.iconBtn.classList.add(CNS.snapping);
          this.placeFromPx(toLeft ? MENU_MARGIN : maxX, top);
          setTimeout(() => this.iconBtn.classList.remove(CNS.snapping), 200);
          this.ratio = {
            x: toLeft ? 0 : 1,
            y: maxY > MENU_MARGIN ? (top - MENU_MARGIN) / (maxY - MENU_MARGIN) : 0
            // 画面の縦幅が狭すぎる場合は、上端に吸い付かせる
          };
        }
        this.opts.onDragEnd?.(this.ratio);
      };
      this.iconBtn.addEventListener("pointerdown", onPointerDown);
      this.iconBtn.addEventListener("pointermove", onPointerMove);
      this.iconBtn.addEventListener("pointerup", endDrag);
      this.iconBtn.addEventListener("pointercancel", endDrag);
      this.iconBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        if (this.dragging) return;
        if (this.justDragged) {
          this.justDragged = false;
          return;
        }
        this.opts.onTap();
      });
    }
    /**
     * 画面の変化への対応を設定する
     * @returns イベントリスナー解除用の関数
     *
     */
    setAdjustOnResize() {
      const onResize = () => {
        this.placeFromRatio();
        this.opts.onResize?.();
      };
      const onFullscreen = () => {
        this.iconBtn.hidden = !!document.fullscreenElement;
      };
      window.addEventListener("resize", onResize);
      document.addEventListener("fullscreenchange", onFullscreen);
      return () => {
        window.removeEventListener("resize", onResize);
        document.removeEventListener("fullscreenchange", onFullscreen);
      };
    }
  };

  // src/ui/menu/action.css
  var action_default = ".action-menu{position:fixed;width:0;height:0;pointer-events:none}.action-btn{--action-btn-size: 60px;position:absolute;margin:calc(-.5 * var(--action-btn-size)) 0 0 calc(-.5 * var(--action-btn-size));left:0;top:0;width:var(--action-btn-size);height:var(--action-btn-size);padding:1px;box-sizing:border-box;border-radius:50%;border:2px solid var(--cs-ink-light);background:var(--cs-ink);color:var(--cs-sub);font-family:Arial Black,sans-serif;font-weight:700;font-size:calc(var(--action-btn-size) * .3);cursor:pointer;-webkit-tap-highlight-color:transparent;user-select:none;-webkit-user-select:none;touch-action:manipulation;opacity:0;pointer-events:none;--fan-distance: var(--fan-radius);translate:0 0;transform:scale(.3);transition:translate .2s cubic-bezier(.58,-.62,.82,1.98),transform .2s cubic-bezier(.58,-.62,.82,1.98),opacity .1s linear .16s,scale .2s ease-out}.action-menu.open .action-btn{translate:calc(cos(var(--action-btn-angle)) * var(--fan-distance)) calc(sin(var(--action-btn-angle)) * var(--fan-distance));transform:scale(1);opacity:1;pointer-events:auto;transition:translate .25s cubic-bezier(.3,1.4,.5,1),transform .25s cubic-bezier(.3,1.4,.5,1),opacity .2s,scale .2s cubic-bezier(.3,1.4,.5,1)}.action-btn svg{width:100%;height:100%;fill:none;stroke:currentColor;stroke-width:2}.action-btn.action-btn-fire{--fire-btn-size: calc(var(--action-btn-size) * 1.6);width:var(--fire-btn-size);height:var(--fire-btn-size);margin:calc(-.5 * var(--fire-btn-size)) 0 0 calc(-.5 * var(--fire-btn-size));background:var(--cs-ink);color:var(--cs-sub);border-color:var(--cs-accent);font-size:calc(var(--action-btn-size) * .36);--fan-distance: calc( var(--fan-radius) + (var(--fire-btn-size) - var(--action-btn-size)) / 2 )}.action-btn:focus-visible{scale:1.2}@media(hover:hover)and (pointer:fine){.action-btn:hover{scale:1.2}}.action-btn:active{scale:.9}.action-btn-fire .action-btn-inner>*{grid-area:1 / 1}.fire-label{-webkit-text-stroke:4px var(--cs-ink);color:var(--cs-sub);paint-order:stroke fill}.action-btn-inner{display:grid;place-items:center;width:100%;height:100%}.action-menu.open .action-btn:nth-child(2){transition-delay:.03s,.03s,.03s,0s}.action-menu.open .action-btn:nth-child(3){transition-delay:.06s,.06s,.06s,0s}@media(prefers-reduced-motion:reduce){.action-btn{transition:opacity .15s,translate 0s .15s,transform 0s .15s}.action-menu.open .action-btn{transition:opacity .15s}}\n";

  // src/ui/menu/action.ts
  var SPREAD_DEG = {
    corner: 105,
    side: 130
  };
  var ACTION_BTN_SIZE = 48;
  var FIRE_BTN_RATIO = 1.5;
  var FAN_RADIUS = MENU_ICON_SIZE / 2 + ACTION_BTN_SIZE * FIRE_BTN_RATIO / 2 + 4;
  var CNS2 = {
    actionMenu: "action-menu",
    open: "open",
    actionBtn: "action-btn",
    actionBtnInner: "action-btn-inner"
  };
  function createActionMenu(opts) {
    const removeStyles = addStyles(opts.root, action_default);
    const actionMenu = document.createElement("div");
    actionMenu.className = CNS2.actionMenu;
    actionMenu.style.setProperty("--fan-radius", `${FAN_RADIUS}px`);
    opts.root.appendChild(actionMenu);
    const actionBtns = opts.actions.map(
      (action) => createActionBtn({
        root: actionMenu,
        ...action,
        onClick: () => {
          action.onClick();
          opts.onAction?.();
        }
      })
    );
    let direction = 180;
    let spread = "side";
    const simplifyAngle = (angle) => {
      while (angle < 0) {
        angle += 360;
      }
      while (angle >= 360) {
        angle -= 360;
      }
      return angle;
    };
    const angleToQuadrant = (angle) => {
      const simplified = simplifyAngle(angle);
      if (simplified >= 0 && simplified < 90) {
        return 1;
      }
      if (simplified >= 90 && simplified < 180) {
        return 2;
      }
      if (simplified >= 180 && simplified < 270) {
        return 3;
      }
      return 4;
    };
    const deriveSimpleDirection = (directionQuadrant) => {
      if (spread === "corner") {
        switch (directionQuadrant) {
          case 1:
            return 45;
          case 2:
            return 135;
          case 3:
            return 225;
          case 4:
            return 315;
        }
      } else {
        switch (directionQuadrant) {
          case 1:
            return 0;
          case 2:
            return 180;
          case 3:
            return 180;
          case 4:
            return 0;
        }
      }
    };
    const layout = () => {
      const n = actionBtns.length;
      const total = SPREAD_DEG[spread];
      const d = deriveSimpleDirection(angleToQuadrant(direction));
      const onRight = d > 90 && d < 270;
      actionBtns.forEach((btn, i) => {
        const t = n === 1 ? 0 : i / (n - 1) * 2 - 1;
        btn.updateAngle(d + (onRight ? -t : t) * total / 2);
      });
    };
    layout();
    return {
      setOpen(open) {
        actionMenu.classList.toggle(CNS2.open, open);
      },
      isOpen() {
        return actionMenu.classList.contains(CNS2.open);
      },
      setCenter(x, y) {
        actionMenu.style.left = `${x}px`;
        actionMenu.style.top = `${y}px`;
      },
      updateActionMenuDirection(angleDeg) {
        direction = simplifyAngle(angleDeg);
        layout();
      },
      updateActionMenuSpreadType(type) {
        spread = type;
        layout();
      },
      destroy() {
        actionBtns.forEach((btn) => btn.destroy());
        actionMenu.remove();
        removeStyles();
      }
    };
  }
  function createActionBtn(opts) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.classList.add(opts.className, CNS2.actionBtn);
    btn.setAttribute("aria-label", opts.ariaLabel);
    btn.tabIndex = -1;
    btn.addEventListener("mousedown", (e) => e.preventDefault());
    btn.style.setProperty("--action-btn-size", `${ACTION_BTN_SIZE}px`);
    btn.style.setProperty(
      "--fire-btn-size",
      `${ACTION_BTN_SIZE * FIRE_BTN_RATIO}px`
    );
    btn.style.setProperty("--action-btn-angle", "0deg");
    const inner = document.createElement("span");
    inner.className = CNS2.actionBtnInner;
    inner.append(opts.content());
    btn.appendChild(inner);
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      opts.onClick();
    });
    btn.addEventListener("touchstart", () => {
    }, { passive: true });
    opts.root.appendChild(btn);
    return {
      updateAngle(angleDeg) {
        btn.style.setProperty("--action-btn-angle", `${angleDeg}deg`);
      },
      destroy() {
        btn.remove();
      }
    };
  }

  // src/ui/menu/index.ts
  var MenuManager = class {
    actionMenu;
    icon;
    opening = false;
    // 連打による二重Openを防ぐためのフラグ
    constructor(opts) {
      this.actionMenu = createActionMenu({
        root: opts.root,
        actions: opts.actions
      });
      this.icon = new MenuIcon({
        root: opts.root,
        // void は 関数の返り値を無視して強制的にundefinedにする演算子
        onTap: () => opts.onTapIcon(this.actionMenu.isOpen()),
        onDragStart: () => opts.onDragStart(),
        onResize: () => this.syncMenu()
      });
    }
    open = () => {
      if (this.actionMenu.isOpen() || this.opening) return;
      this.opening = true;
      this.syncMenu();
      this.actionMenu.setOpen(true);
      this.icon.setOpen(true);
      this.opening = false;
    };
    close = () => {
      if (!this.actionMenu.isOpen()) return;
      this.actionMenu.setOpen(false);
      this.icon.setOpen(false);
    };
    isOpen = () => this.actionMenu.isOpen();
    setVisible = (visible) => {
      this.icon.setVisible(visible);
      this.actionMenu.setOpen(false);
    };
    destroy = () => {
      this.icon.destroy();
      this.actionMenu.destroy();
    };
    syncMenu() {
      const r = this.icon.getCenter();
      const iconX = r.x;
      const iconY = r.y;
      this.actionMenu.setCenter(iconX, iconY);
      this.actionMenu.updateActionMenuDirection(
        Math.atan2(innerHeight / 2 - iconY, innerWidth / 2 - iconX) * 180 / Math.PI
      );
      this.actionMenu.updateActionMenuSpreadType(
        iconY < 120 || iconY > innerHeight - 120 ? "corner" : "side"
      );
    }
  };

  // src/ui/host.css
  var host_default = ":host{--cs-accent: #d63229;--cs-ink: #1f1f1f;--cs-ink-light: #6d6d6d;--cs-ink-lighter: #bfbfbf;--cs-sub: #ffffff}\n";

  // src/ui/host.ts
  var MAX_Z = 2147483647;
  function createUiHost() {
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
      "pointer-events: none"
    ].join(";");
    const host = document.createElement("div");
    host.setAttribute("data-close-sniper", "");
    host.style.cssText = HOST_STYLE;
    const root = host.attachShadow({ mode: "open" });
    const removeStyles = addStyles(root, host_default);
    document.documentElement.appendChild(host);
    let usePopover = typeof host.showPopover === "function";
    const raise = () => {
      if (!usePopover) return;
      try {
        host.setAttribute("popover", "manual");
        if (host.matches(":popover-open")) host.hidePopover();
        host.showPopover();
      } catch {
        usePopover = false;
        host.removeAttribute("popover");
      }
    };
    raise();
    return {
      appendChild(el) {
        root.appendChild(el);
      },
      get root() {
        return root;
      },
      destroy() {
        removeStyles();
        host.remove();
      },
      raise
    };
  }

  // src/ui/reticle.css
  var reticle_default = ".reticle{position:fixed;width:64px;height:64px;transform:translate(-50%,-50%);pointer-events:none}.reticle svg{--stroke-color: var(--cs-accent);--shadow-color: var(--cs-ink);width:100%;height:100%;fill:none;stroke:var(--stroke-color);stroke-width:1.5;filter:drop-shadow(1px 0 0 var(--shadow-color)) drop-shadow(-1px 0 0 var(--shadow-color)) drop-shadow(0 1px 0 var(--shadow-color)) drop-shadow(0 -1px 0 var(--shadow-color));animation:lock-on .35s ease-out,breathe 1.2s ease-in-out .35s infinite}@keyframes lock-on{0%{transform:scale(2.2) rotate(-90deg);opacity:0}to{transform:scale(1) rotate(0);opacity:1}}@keyframes breathe{50%{transform:scale(2);opacity:75%}}@media(prefers-reduced-motion:reduce){.reticle svg{animation:none}}\n";

  // src/ui/utils.ts
  function addStyles(root, css) {
    const doc = root instanceof ShadowRoot ? root.ownerDocument : root;
    const win = doc.defaultView;
    if (!win) return () => {
    };
    const sheet = new win.CSSStyleSheet();
    sheet.replaceSync(css);
    root.adoptedStyleSheets = [...root.adoptedStyleSheets, sheet];
    return () => {
      root.adoptedStyleSheets = root.adoptedStyleSheets.filter(
        (s) => s !== sheet
      );
    };
  }

  // src/ui/reticle.ts
  function createReticle(opts) {
    const removeStyles = addStyles(opts.root, reticle_default);
    const reticle = document.createElement("div");
    reticle.className = "reticle";
    reticle.style.left = `${opts.xPx}px`;
    reticle.style.top = `${opts.yPx}px`;
    reticle.append(createSvgIcon(RETICLE));
    opts.root.appendChild(reticle);
    return {
      setVisible(visible) {
        reticle.hidden = !visible;
      },
      updatePositionFromPx(x, y) {
        reticle.style.left = `${x}px`;
        reticle.style.top = `${y}px`;
      },
      destroy() {
        reticle.remove();
        removeStyles();
      }
    };
  }

  // src/ui/toast.css
  var toast_default = ".toast{position:fixed;left:50%;bottom:24px;translate:-50% 0;background:#00000080;color:#fff;-webkit-text-stroke:3px #000;paint-order:stroke fill;font:16px sans-serif;padding:8px 14px;border-radius:8px;animation:toast-pop .2s cubic-bezier(.23,.81,.59,1.47)}@keyframes toast-pop{0%{transform:translateY(200%);opacity:0}to{transform:translateY(0);opacity:1}}.logo-on-toast{position:absolute;top:-10px;left:-10px;rotate:-15deg;width:30px;height:30px;margin-right:6px}.logo-on-toast>svg{--stroke-color: var(--cs-accent);--shadow-color: var(--cs-ink);width:100%;height:100%;fill:none;stroke:var(--stroke-color);stroke-width:2;filter:drop-shadow(1px 0 0 var(--shadow-color)) drop-shadow(-1px 0 0 var(--shadow-color)) drop-shadow(0 1px 0 var(--shadow-color)) drop-shadow(0 -1px 0 var(--shadow-color))}\n";

  // src/ui/toast.ts
  var TOAST_CLASS_NAME = "toast";
  function popToast(opt) {
    const removeStyles = addStyles(opt.root, toast_default);
    const toast = document.createElement("div");
    toast.classList.add(TOAST_CLASS_NAME);
    toast.textContent = opt.msg;
    const logo = document.createElement("span");
    logo.classList.add("logo-on-toast");
    logo.append(createSvgIcon(RETICLE));
    opt.root.querySelectorAll(".toast").forEach((el) => el.remove());
    toast.appendChild(logo);
    opt.root.appendChild(toast);
    setTimeout(() => {
      toast.remove();
      removeStyles();
    }, opt.durationMs ?? 3e3);
  }

  // src/ui/keyboardManager.ts
  var KeyboardManager = class {
    isActive = false;
    /** keydownを止めたキー。離したときのkeyupも止めるために覚えておく */
    swallowedCodes = /* @__PURE__ */ new Set();
    isActivateKey;
    isDeactivateKey;
    onActivateKey;
    onDeactivateKey;
    keyMap;
    repeatNotAllowdKeys;
    constructor(opts) {
      this.isActivateKey = opts.isActivateKey;
      this.isDeactivateKey = opts.isDeactivateKey ?? ((e) => e.key === "Escape");
      this.onActivateKey = opts.onActivateKey ?? (() => {
      });
      this.onDeactivateKey = opts.onDeactivateKey ?? (() => {
      });
      this.keyMap = opts.keyMap;
      this.repeatNotAllowdKeys = opts.repeatNotAllowdKeys ?? /* @__PURE__ */ new Set();
      window.addEventListener("keydown", this.handleKeyDown, {
        capture: true
      });
      window.addEventListener("keyup", this.handleKeyUp, {
        capture: true
      });
    }
    // (e)=> this.handleKeyDown(e)って渡すと、addEventListenerとは別の関数扱いされて正しくremoveEventListenerできないから、thisに登録した同じ関数を使うこと！！注意ね！！
    destroy() {
      window.removeEventListener("keydown", this.handleKeyDown, {
        capture: true
      });
      window.removeEventListener("keyup", this.handleKeyUp, {
        capture: true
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
    handleKeyDown = (e) => {
      if (e.isComposing) return;
      this.swallowedCodes.delete(e.code);
      if (!this.isActive) {
        if (!this.isActivateKey(e)) return;
        this.swallowKeyDown(e);
        this.onActivateKey();
        return;
      }
      if (this.isDeactivateKey(e)) {
        this.swallowKeyDown(e);
        return this.onDeactivateKey();
      }
      const action = this.keyMap[e.code];
      if (!action || e.ctrlKey || e.metaKey || e.altKey) return;
      this.swallowKeyDown(e);
      if (e.repeat && this.repeatNotAllowdKeys.has(e.key)) return;
      action();
    };
    /** keyupも止めないと、ページが反応する可能性ある */
    handleKeyUp = (e) => {
      if (this.swallowedCodes.delete(e.code)) this.swallow(e);
    };
    /** keydownを止めて、あとで来るkeyupも止められるように覚えておく */
    swallowKeyDown(e) {
      this.swallowedCodes.add(e.code);
      this.swallow(e);
    }
    swallow(e) {
      e.preventDefault();
      e.stopImmediatePropagation();
    }
  };

  // src/ui/hit.css
  var hit_default = '.hit-screen,.hit-ring,.hit-streak,.hit-core,.hit-particle{position:fixed;pointer-events:none}.hit-screen{inset:0;background:#fff}.hit-ring{box-sizing:border-box;border:4px solid var(--cs-accent);border-radius:50%}.hit-streak,.hit-streak:before{clip-path:polygon(0 50%,50% 0,100% 50%,50% 100%)}.hit-streak{background:var(--cs-accent)}.hit-streak:before{content:"";position:absolute;inset:18% 9%;background:#fff}.hit-core{border-radius:50%;background:#fff;box-shadow:0 0 10px 6px #fff,0 0 22px 10px var(--cs-accent)}.hit-particle{overflow:visible}.hit-particle path{fill:#fff;stroke:var(--cs-accent);stroke-width:var(--hit-stroke-width);stroke-linejoin:round;paint-order:stroke}\n';

  // src/ui/hit.ts
  var FLASH = {
    /** 画面全体の白さ (0〜1) */
    screen: 0.1,
    /** 一番長い光の筋の長さ (px) */
    length: 480,
    /** length に対する core の大きさの比率 */
    flashCoreRatio: 0.25,
    /** 光の筋が消えるまでの長さ (ms) */
    duration: 320
  };
  var PARTICLE = {
    /** 個数 */
    count: 8,
    /** 大きさの目安 (px) */
    size: 12,
    /** 赤い縁取りの幅 (px) */
    outline: 0.8,
    /** 飛ぶ距離の目安 (px) */
    distance: 400,
    /** 重力で落ちる距離 (px) */
    drop: 400,
    /** 消えるまでの長さ (ms) */
    duration: 800
  };
  var SCREEN_FLASH_INTERVAL = 500;
  var SCREEN_FLASH_DURATION = 180;
  var PATH_STEPS = 10;
  var lastScreenFlash = -Infinity;
  var HitEffectManager = class {
    removeStyles;
    root;
    showFlash;
    constructor(root, showFlash = true) {
      this.root = root;
      this.showFlash = showFlash;
      this.removeStyles = addStyles(root, hit_default);
    }
    spawn(x, y) {
      spawnHitEffect(this.root, x, y, this.showFlash);
    }
    destroy() {
      this.removeStyles();
    }
  };
  function spawnHitEffect(root, x, y, showFlash) {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if (showFlash) flashScreen(root);
    spawnRing(root, x, y);
    spawnStreaks(root, x, y);
    spawnCore(root, x, y);
    for (let i = 0; i < PARTICLE.count; i++) spawnParticle(root, x, y, i);
  }
  function flashScreen(root) {
    const now = performance.now();
    if (now - lastScreenFlash < SCREEN_FLASH_INTERVAL) return;
    lastScreenFlash = now;
    const el = document.createElement("div");
    el.className = "hit-screen";
    root.append(el);
    playAndRemove(
      el,
      [{ opacity: FLASH.screen }, { opacity: 0 }],
      SCREEN_FLASH_DURATION,
      "ease-out"
    );
  }
  function spawnRing(root, x, y) {
    const el = document.createElement("div");
    const size = FLASH.length * 0.34;
    place(el, x, y, size, size);
    el.className = "hit-ring";
    root.append(el);
    playAndRemove(
      el,
      [
        { transform: "scale(.2)", opacity: 1 },
        { transform: "scale(1)", opacity: 0 }
      ],
      FLASH.duration,
      "cubic-bezier(.1, .8, .3, 1)"
    );
  }
  function spawnStreaks(root, x, y) {
    const tilt = -25 + Math.random() * 20;
    spawnStreak(root, x, y, tilt + 90, FLASH.length * 0.5, 30);
    spawnStreak(root, x, y, tilt + 40, FLASH.length * 0.28, 20);
    spawnStreak(root, x, y, tilt - 40, FLASH.length * 0.28, 20);
    spawnStreak(root, x, y, tilt, FLASH.length, 38);
  }
  function spawnStreak(root, x, y, angle, length, thickness) {
    const el = document.createElement("div");
    place(el, x, y, length, thickness);
    el.className = "hit-streak";
    root.append(el);
    playAndRemove(
      el,
      [
        { transform: `rotate(${angle}deg) scale(.15, 1.6)` },
        { transform: `rotate(${angle}deg) scale(1, 1)`, offset: 0.25 },
        { transform: `rotate(${angle}deg) scale(1.15, 0)` }
      ],
      FLASH.duration,
      "ease-out"
    );
  }
  function spawnCore(root, x, y) {
    const el = document.createElement("div");
    const size = FLASH.length * FLASH.flashCoreRatio;
    place(el, x, y, size, size);
    el.className = "hit-core";
    root.append(el);
    playAndRemove(
      el,
      [
        { transform: "scale(.4)" },
        { transform: "scale(1)", offset: 0.2 },
        { transform: "scale(0)" }
      ],
      FLASH.duration * 0.8,
      "ease-out"
    );
  }
  function spawnParticle(root, x, y, index) {
    const el = createParticle(x, y, PARTICLE.size * (0.7 + Math.random() * 0.6));
    root.append(el);
    const angle = (index + Math.random()) / PARTICLE.count * Math.PI * 2;
    const distance = PARTICLE.distance * (0.6 + Math.random() * 0.6);
    const dx = Math.cos(angle) * distance;
    const dy = Math.sin(angle) * distance;
    const spin = Math.random() * 540 - 270;
    const keyframes = Array.from(
      { length: PATH_STEPS + 1 },
      (_, step) => {
        const t = step / PATH_STEPS;
        const fade = Math.max(0, (t - 0.5) / 0.5);
        const scale = t < 0.2 ? 0.5 + t * 2.5 : 1 - fade * 0.6;
        const px = dx * t;
        const py = dy * t + PARTICLE.drop * t * t;
        return {
          transform: `translate(${px}px, ${py}px) rotate(${spin * t}deg) scale(${scale})`,
          opacity: 1 - fade
        };
      }
    );
    playAndRemove(el, keyframes, PARTICLE.duration, "linear");
  }
  function createParticle(x, y, size) {
    const svg = createSvgIcon(EXPLOSION);
    svg.classList.add("hit-particle");
    place(svg, x, y, size, size);
    svg.style.setProperty(
      "--hit-stroke-width",
      String(PARTICLE.outline * 2 * 32 / size)
    );
    return svg;
  }
  function place(el, x, y, width, height) {
    el.style.left = `${x - width / 2}px`;
    el.style.top = `${y - height / 2}px`;
    el.style.width = `${width}px`;
    el.style.height = `${height}px`;
  }
  function playAndRemove(el, keyframes, duration, easing) {
    const animation = el.animate(keyframes, {
      duration,
      easing,
      fill: "forwards"
    });
    animation.onfinish = () => el.remove();
  }

  // src/app/candidate-marker.css
  var candidate_marker_default = ".close-sniper-candidate{outline:4px solid #f0cc00!important;outline-offset:2px!important;box-shadow:0 0 0 10px #000!important}\n";

  // src/app/highlightManager.ts
  var HighlightManager = class {
    // 最後のdestroyの全数調査で確実にremoveするために、weakmapではなく普通のmapで保持する。
    HIGHLIGHT_CLASS = "close-sniper-candidate";
    styleCleanups = /* @__PURE__ */ new Map();
    constructor() {
    }
    highlight(c) {
      this.refreshStyleInjectedDocs();
      if (Array.isArray(c)) {
        c.forEach((c2) => this.highlightSingle(c2));
      } else {
        this.highlightSingle(c);
      }
    }
    highlightSingle(c) {
      const doc = c.elem.ownerDocument;
      this.injectStyles(doc);
      c.elem.classList.add(this.HIGHLIGHT_CLASS);
    }
    clearHighlight(c) {
      if (Array.isArray(c)) {
        c.forEach((c2) => {
          c2.elem.classList.remove(this.HIGHLIGHT_CLASS);
        });
      } else {
        c.elem.classList.remove(this.HIGHLIGHT_CLASS);
      }
    }
    destroy() {
      this.styleCleanups.forEach((cleanup) => cleanup());
      this.styleCleanups.clear();
    }
    injectStyles(doc) {
      if (this.styleCleanups.has(doc)) return;
      if (!doc.defaultView) return;
      this.styleCleanups.set(doc, addStyles(doc, candidate_marker_default));
    }
    /**
     * WeakMapではないので、定期的に破棄されたやつがいないか確認してクリーンに保つ
     */
    refreshStyleInjectedDocs() {
      for (const [doc, cleanup] of this.styleCleanups) {
        if (doc.defaultView) continue;
        cleanup();
        this.styleCleanups.delete(doc);
      }
    }
  };

  // src/app/CandidatesProvider/store.ts
  var CandidateStore = class {
    hm = new HighlightManager();
    found = /* @__PURE__ */ new Map();
    firedElems = /* @__PURE__ */ new WeakSet();
    search(excludeFired = false) {
      if (!excludeFired) this.firedElems = /* @__PURE__ */ new WeakSet();
      this.found.clear();
      const found = findCloseCandidatesDeep();
      if (excludeFired) {
        found.filter((c) => !this.firedElems.has(c.elem)).forEach((c) => this.found.set(createRandomId(), c));
      } else {
        found.forEach((c) => this.found.set(createRandomId(), c));
      }
      return Array.from(this.found.entries());
    }
    setHighlight(on) {
      const candidates = [...this.found.values()];
      if (on) this.hm.highlight(candidates);
      else this.hm.clearHighlight(candidates);
    }
    fire(key) {
      const f = this.found.get(key);
      if (!f) {
        return false;
      }
      const result = fire(f.elem);
      this.firedElems.add(f.elem);
      return result;
    }
    get(key) {
      return this.found.get(key);
    }
    clear() {
      this.setHighlight(false);
      this.found.clear();
    }
    destroy() {
      this.clear();
      this.hm.destroy();
    }
  };

  // src/app/CandidatesProvider/FrameAgent.ts
  var FrameAgent = class {
    uplink;
    children;
    agentId = createRandomId();
    unsubscribes = [];
    sessionId = null;
    // null = 検索していない
    store;
    constructor(uplink, children2) {
      document.documentElement.setAttribute(ATTR_CS_AGENT, "");
      this.uplink = uplink;
      this.children = children2;
      this.store = new CandidateStore();
      this.unsubscribes.push(
        uplink.onCommand(this.onCommand),
        children2.onReport(this.onChildReport)
      );
    }
    // コールバックに渡すのでthis固定のためにアロー関数で定義する
    onCommand = (cmd) => {
      switch (cmd.type) {
        case "search-start": {
          this.stopWatching();
          this.store.clear();
          this.sessionId = cmd.sessionId;
          const found = this.store.search(cmd.excludeFired);
          this.uplink.report({
            type: "candidates",
            sessionId: cmd.sessionId,
            agentId: this.agentId,
            candidates: found.map(([id, c]) => {
              const rect = rectOf(c);
              if (!rect) return null;
              return {
                agentId: this.agentId,
                candidateId: id,
                score: c.score,
                adjustedRect: rect,
                reasons: c.reasons,
                getRect: () => rectOf(c)
              };
            }).filter((c) => !!c)
          });
          break;
        }
        case "click": {
          if (this.agentId !== cmd.agentId) break;
          const ok = this.sessionId === cmd.sessionId && this.store.fire(cmd.candidateId);
          this.uplink.report(
            ok ? {
              type: "click-result",
              sessionId: cmd.sessionId,
              requestId: cmd.requestId,
              ok: true
            } : {
              type: "click-result",
              sessionId: cmd.sessionId,
              requestId: cmd.requestId,
              ok: false,
              reason: this.sessionId !== cmd.sessionId ? "inactive" : "not-found"
            }
          );
          break;
        }
        case "search-end":
          this.sessionId = null;
          this.store.clear();
          this.stopWatching();
          break;
        case "highlight":
          if (this.sessionId !== cmd.sessionId) break;
          this.store.setHighlight(cmd.on);
          break;
        case "focus": {
          if (this.sessionId !== cmd.sessionId) break;
          this.stopWatching();
          if (cmd.agentId !== this.agentId || !cmd.candidateId) break;
          const c = this.store.get(cmd.candidateId);
          if (c) this.startWatching(cmd.candidateId, c);
          break;
        }
      }
      this.children.send(cmd);
    };
    onChildReport = (r) => {
      this.uplink.report(r);
    };
    watchRaf = null;
    startWatching(id, c) {
      let last = "";
      const tick = () => {
        if (!c.elem.isConnected) return;
        const sessionId = this.sessionId;
        if (!sessionId) return;
        const r = rectOf(c);
        if (!r) return;
        const key = `${Math.round(r.x)},${Math.round(r.y)},${Math.round(r.width)},${Math.round(r.height)}`;
        if (key !== last) {
          last = key;
          this.uplink.report({
            type: "rect-update",
            sessionId,
            agentId: this.agentId,
            candidateId: id,
            rect: r
          });
        }
        this.watchRaf = requestAnimationFrame(tick);
      };
      this.watchRaf = requestAnimationFrame(tick);
    }
    stopWatching() {
      if (this.watchRaf !== null) cancelAnimationFrame(this.watchRaf);
      this.watchRaf = null;
    }
    destroy() {
      this.stopWatching();
      this.store.destroy();
      this.unsubscribes.forEach((off) => off());
    }
  };
  function rectOf(c) {
    if (!c.elem.isConnected) return null;
    const off = c.frameOffset();
    if (!off) return null;
    const r = c.elem.getBoundingClientRect();
    return { x: r.x + off.x, y: r.y + off.y, width: r.width, height: r.height };
  }

  // src/app/CandidatesProvider/remote.ts
  var COLLECT_MS = 100;
  var CLICK_TIMEOUT_MS = 2e3;
  var RemoteCandidateProvider = class {
    agentLink;
    turnOffLink;
    sessionId = null;
    entries = /* @__PURE__ */ new Map();
    // key → 候補
    collecting = null;
    pendingClicks = /* @__PURE__ */ new Map();
    constructor({ agent }) {
      this.agentLink = agent;
      this.turnOffLink = agent.onReport(this.onReport);
    }
    // ── 受け取り:種類ごとに振り分ける ──
    onReport = (r) => {
      if (r.sessionId !== this.sessionId) return;
      switch (r.type) {
        case "candidates": {
          if (!this.collecting) return;
          r.candidates.forEach((c) => this.addEntry(c));
          break;
        }
        case "rect-update": {
          const e = this.entries.get(r.candidateId);
          if (e) e.getRect = () => r.rect;
          break;
        }
        case "click-result":
          this.pendingClicks.get(r.requestId)?.(r.ok);
          this.pendingClicks.delete(r.requestId);
          break;
      }
    };
    // ── 送る:各メソッドの中で send する ──
    fetch({ excludeFired = false } = {}) {
      this.entries.clear();
      const sessionId = createRandomId();
      this.sessionId = sessionId;
      const p = new Promise((resolve) => {
        const done = () => {
          clearTimeout(timer);
          this.collecting = null;
          resolve(Array.from(this.entries, remoteEntryToView));
        };
        const timer = setTimeout(done, COLLECT_MS);
        this.collecting = { done };
      });
      this.agentLink.send({ type: "search-start", sessionId, excludeFired });
      return p;
    }
    fire(c) {
      const e = this.entries.get(c.key);
      if (!e || !this.sessionId) return Promise.resolve(false);
      const requestId = createRandomId();
      this.agentLink.send({
        type: "click",
        sessionId: this.sessionId,
        requestId,
        agentId: e.agentId,
        candidateId: e.candidateId
      });
      return new Promise((resolve) => {
        this.pendingClicks.set(requestId, resolve);
        setTimeout(() => {
          if (this.pendingClicks.delete(requestId)) resolve(false);
        }, CLICK_TIMEOUT_MS);
      });
    }
    focus(c) {
      if (!this.sessionId) return;
      if (c === null) {
        this.agentLink.send({
          type: "focus",
          sessionId: this.sessionId,
          agentId: null,
          candidateId: null
        });
        return;
      }
      const e = this.entries.get(c.key);
      if (!e) return;
      this.agentLink.send({
        type: "focus",
        sessionId: this.sessionId,
        agentId: e.agentId,
        candidateId: e.candidateId
      });
    }
    setHighlight(on) {
      if (!this.sessionId) return;
      this.agentLink.send({
        type: "highlight",
        sessionId: this.sessionId,
        on,
        candidateIds: on ? [...this.entries.keys()] : void 0
      });
    }
    addEntry(c) {
      this.entries.set(c.candidateId, {
        agentId: c.agentId,
        candidateId: c.candidateId,
        score: c.score,
        reasons: c.reasons ?? [],
        getRect: c.getRect
        // トップのFrameAgentが作ったリアルタイムで更新し直せる関数
      });
    }
    clear() {
      this.collecting?.done();
      this.pendingClicks.forEach((resolve) => resolve(false));
      this.pendingClicks.clear();
      if (this.sessionId)
        this.agentLink.send({ type: "search-end", sessionId: this.sessionId });
      this.sessionId = null;
      this.entries.clear();
    }
    destroy() {
      this.clear();
      this.turnOffLink();
    }
  };
  function remoteEntryToView([key, e]) {
    return {
      key,
      score: e.score,
      reasons: e.reasons,
      getRect: () => {
        const r = e.getRect();
        if (!r) return null;
        return {
          x: r.x,
          y: r.y,
          width: r.width,
          height: r.height
        };
      }
    };
  }

  // src/app/CandidatesManager.ts
  var CandidatesManager = class {
    provider;
    candidates = null;
    focusedIdx = 0;
    onSetFocus = null;
    refreshing = null;
    generation = 0;
    // 検索の世代。検索中に古い検索が終わった場合は無視するために使う
    constructor(provider, {
      onSetFocus
    } = {}) {
      this.provider = provider;
      this.onSetFocus = onSetFocus ?? null;
    }
    /**
     *
     * @param opts
     * @returns 見つかった候補の数を返す。検索中なら、実行中の検索と同じ結果を返す。取り消されたときはnullを返す
     */
    refresh(opts) {
      if (this.refreshing) return this.refreshing;
      const p = this._refresh(opts).finally(() => {
        if (this.refreshing === p) this.refreshing = null;
      });
      this.refreshing = p;
      return p;
    }
    async _refresh(opts) {
      this.clear();
      const gen = ++this.generation;
      const list = await this.provider.fetch(opts);
      if (gen !== this.generation) return null;
      this.candidates = list.sort((a, b) => b.score - a.score);
      this.provider.setHighlight(true);
      this.focusedIdx = 0;
      this.focus(this.focusedCandidate);
      return this.candidates.length;
    }
    focus(c) {
      this.provider.focus(c);
      this.onSetFocus?.(c);
    }
    /** 検索結果を破棄する。検索中のPromiseがあれば取り消す */
    clear() {
      this.generation++;
      this.refreshing = null;
      this.provider.clear();
      if (!this.candidates) return;
      this.focus(null);
      this.candidates = null;
      this.focusedIdx = 0;
    }
    /*** 現在の候補の中で、次の候補にフォーカスを移す
     * @return フォーカスされた候補、candidatesが空ならnull
     */
    next() {
      if (!this.candidates) return null;
      const lastIdx = this.candidates.length - 1;
      const nextIdx = this.focusedIdx + 1;
      this.focusedIdx = nextIdx > lastIdx ? 0 : nextIdx;
      this.provider.focus(this.focusedCandidate);
      this.onSetFocus?.(this.focusedCandidate);
      return this.focusedCandidate;
    }
    prev() {
      if (!this.candidates) return null;
      const lastIdx = this.candidates.length - 1;
      const prevIdx = this.focusedIdx - 1;
      this.focusedIdx = prevIdx < 0 ? lastIdx : prevIdx;
      this.provider.focus(this.focusedCandidate);
      this.onSetFocus?.(this.focusedCandidate);
      return this.focusedCandidate;
    }
    fire(c) {
      return this.provider.fire(c);
    }
    get focusedCandidate() {
      return this.candidates?.[this.focusedIdx] ?? null;
    }
    get allCandidates() {
      return this.candidates;
    }
    get candidateCount() {
      return this.candidates?.length ?? 0;
    }
    get hasCandidates() {
      return this.candidates !== null && this.candidates.length > 0;
    }
    destroy() {
      this.clear();
      this.provider.destroy();
    }
  };

  // src/app/reticleManager.ts
  var ReticleManager = class {
    reticle = null;
    rafId = null;
    isTracking = false;
    stopTracking = null;
    //** すでに存在する照準を破棄し、新しい照準を生成する */
    setTarget(c, root) {
      this.clear();
      const pos = this.elemCenter(c);
      if (!pos) return;
      this.reticle = createReticle({
        root,
        xPx: pos.x,
        yPx: pos.y
      });
      this.startTracking(c);
    }
    clear() {
      this.stopTracking?.();
      this.stopTracking = null;
      this.reticle?.destroy();
      this.reticle = null;
    }
    /** 要素の中心を、トップのビューポート座標で返す（iframeの入れ子にも対応） */
    elemCenter(c) {
      const r = c.getRect();
      if (!r) return null;
      const x = r.x + r.width / 2;
      const y = r.y + r.height / 2;
      return { x, y };
    }
    /** 要素の位置を追跡し、照準を更新する
     * 現状照準は1つしかないので、毎フレーム更新しても問題ないという判断。
     * @param c - 追跡する要素
     */
    startTracking(c) {
      if (this.isTracking || this.rafId !== null) return;
      const update = () => {
        if (!this.isTracking) return;
        this.rafId = null;
        const pos = this.elemCenter(c);
        if (pos) {
          this.reticle?.updatePositionFromPx(pos.x, pos.y);
          this.rafId = requestAnimationFrame(update);
        } else {
          this.clear();
        }
      };
      this.isTracking = true;
      this.stopTracking = () => {
        this.isTracking = false;
        if (this.rafId !== null) cancelAnimationFrame(this.rafId);
        this.rafId = null;
      };
      update();
    }
  };

  // src/app/CloseSniper.ts
  var CloseSniper = class {
    uiHost;
    mm;
    rm;
    // rmの処理はすべてccmのハンドラ内で行うようにする
    km;
    cm;
    hem;
    onDestroy;
    // 二重終了防止フラグ
    destroyed = false;
    constructor({ provider, onDestroy: onDestroy2, autoStart = false }) {
      this.onDestroy = onDestroy2 ?? (() => {
      });
      this.uiHost = createUiHost();
      this.rm = new ReticleManager();
      this.cm = new CandidatesManager(provider, {
        onSetFocus: (candidate) => {
          if (candidate) {
            this.rm.setTarget(candidate, this.uiHost.root);
          } else {
            this.rm.clear();
          }
        }
      });
      this.km = new KeyboardManager({
        isActivateKey: (e) => {
          if (e.code !== "KeyX" || !e.shiftKey) return false;
          if (e.altKey) return true;
          return e.getModifierState("AltGraph") && e.key.toLowerCase() === "x";
        },
        onActivateKey: () => void this.readyAndAim(),
        onDeactivateKey: () => this.standDown(),
        keyMap: {
          ArrowRight: () => this.nextCandidate(),
          ArrowUp: () => this.prevCandidate(),
          ArrowLeft: () => this.prevCandidate(),
          ArrowDown: () => this.nextCandidate(),
          KeyL: () => this.nextCandidate(),
          KeyH: () => this.prevCandidate(),
          KeyK: () => this.prevCandidate(),
          KeyJ: () => this.nextCandidate(),
          Enter: () => void this.fire(),
          NumpadEnter: () => void this.fire(),
          Space: () => void this.fire()
        }
      });
      this.mm = new MenuManager({
        root: this.uiHost.root,
        onTapIcon: (isOpen) => void (isOpen ? this.standDown() : this.readyAndAim()),
        onDragStart: () => this.standDown(),
        actions: [
          {
            ariaLabel: "Previous Candidate",
            content: () => createSvgIcon(CHEVRON_UP),
            className: "action-btn-prev",
            onClick: () => this.prevCandidate()
          },
          {
            ariaLabel: "FIRE!",
            content: () => {
              const label = document.createElement("span");
              label.className = "fire-label";
              label.textContent = "FIRE!";
              const fragment = document.createDocumentFragment();
              fragment.append(createSvgIcon(EXPLOSION), label);
              return fragment;
            },
            className: "action-btn-fire",
            onClick: () => void this.fire()
          },
          {
            ariaLabel: "Next Candidate",
            content: () => createSvgIcon(CHEVRON_DOWN),
            className: "action-btn-next",
            onClick: () => this.nextCandidate()
          }
        ]
      });
      this.hem = new HitEffectManager(this.uiHost.root);
      if (autoStart) void this.readyAndAim();
    }
    /**
     * ページ内の候補を検索する
     * @returns 候補が見つかった場合はtrue、見つからなかった場合はfalse
     */
    async searchCandidates() {
      const found = await this.cm.refresh();
      if (found === null) return false;
      popToast({
        root: this.uiHost.root,
        msg: found > 0 ? `\u5019\u88DC\u3092 ${found}\u4EF6 \u898B\u3064\u3051\u307E\u3057\u305F` : "\u5019\u88DC\u304C\u898B\u3064\u304B\u308A\u307E\u305B\u3093\u3067\u3057\u305F"
      });
      console.table(
        this.cm.allCandidates?.map((c) => ({
          score: c.score,
          reason: c.reasons.join(", ")
        }))
      );
      return found > 0;
    }
    nextCandidate() {
      this.cm.next();
    }
    prevCandidate() {
      this.cm.prev();
    }
    async readyAndAim() {
      this.uiHost.raise();
      releaseFocusFromIframe();
      const shouldOpen = await this.searchCandidates();
      if (!shouldOpen) return;
      this.km.activate();
      this.mm.open();
    }
    standDown() {
      this.cm.clear();
      this.rm.clear();
      this.km.deactivate();
      this.mm.close();
    }
    async fire() {
      const candidate = this.cm.focusedCandidate;
      if (!candidate) return;
      const rect = candidate.getRect();
      await this.cm.fire(candidate);
      releaseFocusFromIframe();
      this.uiHost.raise();
      if (rect) this.hem.spawn(rect.x + rect.width / 2, rect.y + rect.height / 2);
      const count = await this.cm.refresh({ excludeFired: true });
      releaseFocusFromIframe();
      if (count === null) return;
      if (count > 0) return;
      this.standDown();
      popToast({
        root: this.uiHost.root,
        msg: "\u3059\u3079\u3066\u306E\u5019\u88DC\u306B\u75DB\u6483\u3092\u4E0E\u3048\u307E\u3057\u305F"
      });
    }
    toggle() {
      if (this.mm.isOpen()) this.standDown();
      else void this.readyAndAim();
    }
    destroy() {
      if (this.destroyed) return;
      this.destroyed = true;
      this.mm.destroy();
      this.rm.clear();
      this.cm.destroy();
      this.km.destroy();
      this.hem.destroy();
      this.uiHost.destroy();
      this.onDestroy();
    }
  };

  // src/transport/frameChildrenLink.ts
  var FrameChildrenLink = class {
    win;
    listeners = /* @__PURE__ */ new Set();
    /** agentId → その FrameAgent がいる方向の直下の iframe(click / focus の転送先) */
    routes = /* @__PURE__ */ new Map();
    /** candidateId → 中継した候補の記録 */
    relayed = /* @__PURE__ */ new Map();
    /** 子フレームから届いた報告をリスナーに通知する */
    notifyListeners = (r) => this.listeners.forEach((cb) => cb(r));
    constructor(win) {
      this.win = win;
      this.win.addEventListener("message", this.onMessage);
    }
    /** 下(子フレーム)から報告が届いたときに呼んでほしい関数を、ChildrenLink に預けておくための窓口 */
    onReport(cb) {
      this.listeners.add(cb);
      return () => this.listeners.delete(cb);
    }
    destroy() {
      this.win.removeEventListener("message", this.onMessage);
      this.listeners.clear();
      this.routes.clear();
      this.relayed.clear();
    }
    //****************
    // *下方向の送信 =>
    //****************
    send(cmd) {
      if (cmd.type === "search-start" || cmd.type === "search-end") {
        this.routes.clear();
        this.relayed.clear();
      }
      const targetAgent = (cmd2) => {
        if (cmd2.type === "click") return cmd2.agentId;
        if (cmd2.type === "focus") return cmd2.agentId;
        return null;
      };
      const targetAgentId = targetAgent(cmd);
      if (targetAgentId !== null) {
        const via = this.routes.get(targetAgentId);
        if (via?.isConnected) this.postTo(via, cmd);
        if (cmd.type === "focus") this.broadcastExcept(cmd, via);
        return;
      }
      this.broadcastExcept(cmd);
    }
    postTo(iframe, cmd) {
      const msg = {
        namespace: WIRE_NAMESPACE,
        ver: PROTOCOL_VERSION,
        dir: "down",
        cmd
      };
      iframe.contentWindow?.postMessage(msg, "*");
    }
    broadcastExcept(cmd, except) {
      for (const f of this.win.document.querySelectorAll("iframe")) {
        if (f !== except) this.postTo(f, cmd);
      }
    }
    //****************
    // *下方向の送信 <=
    //****************
    // ****************
    // *下方向からの受信 =>
    // ****************
    onMessage = (e) => {
      if (!isWireMessage(e.data) || e.data.dir !== "up") return;
      const via = this.findChildIframe(e.source);
      if (!via) return;
      const r = e.data.report;
      switch (r.type) {
        case "candidates": {
          const off = frameOffset([via]);
          if (!off) return;
          const candidates = [];
          this.routes.set(r.agentId, via);
          for (const c of r.candidates) {
            this.routes.set(c.agentId, via);
            const entry = { via, rectInFrame: c.adjustedRect };
            this.relayed.set(c.candidateId, entry);
            candidates.push({
              ...c,
              adjustedRect: addOffset(c.adjustedRect, off),
              getRect: () => {
                if (!entry.via.isConnected) return null;
                const o = frameOffset([entry.via]);
                return o ? addOffset(entry.rectInFrame, o) : null;
              }
            });
          }
          this.notifyListeners({ ...r, candidates });
          break;
        }
        case "rect-update": {
          const entry = this.relayed.get(r.candidateId);
          if (!entry) return;
          entry.rectInFrame = r.rect;
          const off = frameOffset([via]);
          if (off) this.notifyListeners({ ...r, rect: addOffset(r.rect, off) });
          break;
        }
        case "click-result":
          this.notifyListeners(r);
      }
    };
    /** event.source と一致する contentWindow を持つ**直下** の iframe を探す */
    findChildIframe(source) {
      if (!source) return null;
      for (const f of this.win.document.querySelectorAll("iframe")) {
        if (f.contentWindow === source) return f;
      }
      return null;
    }
    // ****************
    // *下方向からの受信 <=
    // ****************
  };
  function addOffset(r, o) {
    return { x: r.x + o.x, y: r.y + o.y, width: r.width, height: r.height };
  }

  // src/transport/frameParentLink.ts
  var FrameParentLink = class {
    listeners = /* @__PURE__ */ new Set();
    win;
    constructor(win) {
      this.win = win;
      this.win.addEventListener("message", this.onMessage);
    }
    // 上へ送る:親の window に message イベントを起こす
    report(r) {
      const msg = {
        namespace: WIRE_NAMESPACE,
        ver: PROTOCOL_VERSION,
        dir: "up",
        report: toInterim(r)
        // getRect を外す(関数は送れないため)
      };
      this.win.parent.postMessage(msg, "*");
    }
    // 上から受け取る:自分の window に届いた message を聞く
    onMessage = (e) => {
      if (e.source !== this.win.parent) return;
      if (!isWireMessage(e.data) || e.data.dir !== "down") return;
      const cmd = e.data.cmd;
      this.listeners.forEach((cb) => cb(cmd));
    };
    onCommand(cb) {
      this.listeners.add(cb);
      return () => this.listeners.delete(cb);
    }
    destroy() {
      this.win.removeEventListener("message", this.onMessage);
      this.listeners.clear();
    }
  };
  function toInterim(r) {
    if (r.type !== "candidates") return r;
    return {
      ...r,
      candidates: r.candidates.map(({ getRect: _drop, ...rest }) => rest)
    };
  }

  // src/transport/localLink.ts
  var LocalLink = class {
    commandListeners = /* @__PURE__ */ new Set();
    reportListeners = /* @__PURE__ */ new Set();
    /** トップの FrameAgent に渡す */
    agentSide = {
      onCommand: (cb) => {
        this.commandListeners.add(cb);
        return () => this.commandListeners.delete(cb);
      },
      report: (r) => {
        queueMicrotask(() => this.reportListeners.forEach((cb) => cb(r)));
      },
      destroy: () => {
      }
    };
    /** RemoteCandidateProvider に渡す*/
    controllerSide = {
      send: (cmd) => {
        queueMicrotask(() => this.commandListeners.forEach((cb) => cb(cmd)));
      },
      onReport: (cb) => {
        this.reportListeners.add(cb);
        return () => this.reportListeners.delete(cb);
      },
      destroy: () => {
      }
    };
    destroy() {
      this.commandListeners.clear();
      this.reportListeners.clear();
    }
  };

  // src/entry/ios-userscripts.ts
  var MAIN_KEY = "__closeSniper";
  var AGENT_KEY = "__closeSniperAgent";
  var isTop = window === window.top;
  var children = new FrameChildrenLink(window);
  var onDestroy = () => {
    delete window[MAIN_KEY];
    delete window[AGENT_KEY];
  };
  if (isTop) {
    const link = new LocalLink();
    window[AGENT_KEY] = new FrameAgent(link.agentSide, children);
    const provider = new RemoteCandidateProvider({ agent: link.controllerSide });
    window[MAIN_KEY] = new CloseSniper({
      provider,
      onDestroy,
      autoStart: false
    });
  } else {
    window[AGENT_KEY] = new FrameAgent(new FrameParentLink(window), children);
  }
})();
