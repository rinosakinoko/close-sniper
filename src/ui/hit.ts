/** 閃光 */
const FLASH = {
  /** 画面全体の白さ (0〜1) */
  screen: 0.7,
  /** 一番長い光の筋の長さ (px) */
  length: 480,
  /** 光の筋が消えるまでの長さ (ms) */
  duration: 320,
} as const;

/** 飛び散る粒子 */
const PARTICLE = {
  /** 個数 */
  count: 14,
  /** 大きさの目安 (px) */
  size: 10,
  /** 赤い縁取りの幅 (px) */
  outline: 1,
  /** 飛ぶ距離の目安 (px) */
  distance: 300,
  /** 重力で落ちる距離 (px) */
  drop: 150,
  /** 消えるまでの長さ (ms) */
  duration: 500,
} as const;

// 連射で画面が点滅し続けないための間隔 (ms)。
// 1 秒に 3 回を超える点滅は光過敏性発作の危険があるので、334 未満にしないこと
const SCREEN_FLASH_INTERVAL = 500;
const SCREEN_FLASH_DURATION = 180;

// 放物線を何本の直線で近似するか
const PATH_STEPS = 10;

const SVG_NS = "http://www.w3.org/2000/svg";

// FIRE! ボタンの着弾アイコンと同じパス (viewBox 0 0 32 32)
const BURST_PATH =
  "M13.5 1.7Q16.5 12 19.9 7.3Q19 12 26.7 7Q19.8 14.7 28 16.4Q21.3 17.4 28.8 22.8Q19.3 19 21.4 24.4Q17.8 20.7 17.9 29.4Q15.2 19.4 9.6 25.5Q12.3 19.4 3.4 23.3Q12.5 16.6 3.7 13.6Q12 14 5.6 6.6Q14.1 12.5 13.5 1.7Z";

let lastScreenFlash = -Infinity;

/**
 * 命中エフェクトを (x, y) に出す。座標はビューポート基準の px。
 * 座標は撃つ前に取得し、uiHost.raise() の後に呼ぶこと。
 */
export function spawnHitEffect(root: ShadowRoot, x: number, y: number): void {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  // 後に追加したものほど手前に表示される
  flashScreen(root);
  spawnRing(root, x, y);
  spawnStreaks(root, x, y);
  spawnCore(root, x, y);
  for (let i = 0; i < PARTICLE.count; i++) spawnParticle(root, x, y, i);
}

/** 画面全体を一瞬白くする */
function flashScreen(root: ShadowRoot): void {
  const now = performance.now();
  if (now - lastScreenFlash < SCREEN_FLASH_INTERVAL) return;
  lastScreenFlash = now;

  const el = document.createElement("div");
  el.style.cssText =
    "position:fixed;inset:0;background:#fff;pointer-events:none";
  root.append(el);
  playAndRemove(
    el,
    [{ opacity: FLASH.screen }, { opacity: 0 }],
    SCREEN_FLASH_DURATION,
    "ease-out",
  );
}

/** 外へ広がる輪 */
function spawnRing(root: ShadowRoot, x: number, y: number): void {
  const el = document.createElement("div");
  const size = FLASH.length * 0.34;
  place(el, x, y, size, size);
  el.style.cssText +=
    ";box-sizing:border-box;border-radius:50%;border:4px solid var(--cs-accent)";
  root.append(el);
  playAndRemove(
    el,
    [
      { transform: "scale(.2)", opacity: 1 },
      { transform: "scale(1)", opacity: 0 },
    ],
    FLASH.duration,
    "cubic-bezier(.1, .8, .3, 1)",
  );
}

/** 長い光の筋 1 本と、交差する短い筋 3 本。角度は毎回少し変える */
function spawnStreaks(root: ShadowRoot, x: number, y: number): void {
  const tilt = -25 + Math.random() * 20;
  spawnStreak(root, x, y, tilt + 90, FLASH.length * 0.5, 30);
  spawnStreak(root, x, y, tilt + 40, FLASH.length * 0.28, 20);
  spawnStreak(root, x, y, tilt - 40, FLASH.length * 0.28, 20);
  spawnStreak(root, x, y, tilt, FLASH.length, 38);
}

/** 両端がとがった光の筋。白い芯に赤い縁を付けて、白いページでも見えるようにする */
function spawnStreak(
  root: ShadowRoot,
  x: number,
  y: number,
  angle: number,
  length: number,
  thickness: number,
): void {
  const diamond = "clip-path:polygon(0 50%,50% 0,100% 50%,50% 100%)";
  const el = document.createElement("div");
  place(el, x, y, length, thickness);
  el.style.cssText += `;background:var(--cs-accent);${diamond}`;

  const core = document.createElement("div");
  core.style.cssText = `position:absolute;inset:18% 9%;background:#fff;${diamond}`;
  el.append(core);
  root.append(el);

  playAndRemove(
    el,
    [
      { transform: `rotate(${angle}deg) scale(.15, 1.6)` },
      { transform: `rotate(${angle}deg) scale(1, 1)`, offset: 0.25 },
      { transform: `rotate(${angle}deg) scale(1.15, 0)` },
    ],
    FLASH.duration,
    "ease-out",
  );
}

/** 中心の丸い光 */
function spawnCore(root: ShadowRoot, x: number, y: number): void {
  const el = document.createElement("div");
  const size = FLASH.length * 0.07;
  place(el, x, y, size, size);
  el.style.cssText +=
    ";border-radius:50%;background:#fff;box-shadow:0 0 10px 6px #fff,0 0 22px 10px var(--cs-accent)";
  root.append(el);
  playAndRemove(
    el,
    [
      { transform: "scale(.4)" },
      { transform: "scale(1)", offset: 0.2 },
      { transform: "scale(0)" },
    ],
    FLASH.duration * 0.8,
    "ease-out",
  );
}

/** 放物線を描いて飛び、飛びながら消える粒子 */
function spawnParticle(
  root: ShadowRoot,
  x: number,
  y: number,
  index: number,
): void {
  const el = createParticle(x, y, PARTICLE.size * (0.7 + Math.random() * 0.6));
  root.append(el);

  const angle = ((index + Math.random()) / PARTICLE.count) * Math.PI * 2;
  const distance = PARTICLE.distance * (0.6 + Math.random() * 0.6);
  const dx = Math.cos(angle) * distance;
  const dy = Math.sin(angle) * distance;
  const spin = Math.random() * 540 - 270;

  // 横は等速、縦は重力で加速する。軌道を先に計算し、短い直線をつないで近似する
  const keyframes = Array.from(
    { length: PATH_STEPS + 1 },
    (_, step): Keyframe => {
      const t = step / PATH_STEPS;
      const fade = Math.max(0, (t - 0.5) / 0.5); // 後半は飛びながら縮んで透けていく
      const scale = t < 0.2 ? 0.5 + t * 2.5 : 1 - fade * 0.6;
      const px = dx * t;
      const py = dy * t + PARTICLE.drop * t * t;
      return {
        transform: `translate(${px}px, ${py}px) rotate(${spin * t}deg) scale(${scale})`,
        opacity: 1 - fade,
      };
    },
  );
  playAndRemove(el, keyframes, PARTICLE.duration, "linear");
}

/** 着弾の形をした、白地に赤い縁取りの SVG */
function createParticle(x: number, y: number, size: number): SVGSVGElement {
  const svg = document.createElementNS(SVG_NS, "svg");
  svg.setAttribute("viewBox", "0 0 32 32");
  svg.setAttribute("aria-hidden", "true");
  place(svg, x, y, size, size);
  svg.style.overflow = "visible";

  const path = document.createElementNS(SVG_NS, "path");
  path.setAttribute("d", BURST_PATH);
  // 線は形の内外に半分ずつ乗る。塗りを上に重ねて、小さくても白がつぶれないようにする
  const strokeWidth = (PARTICLE.outline * 2 * 32) / size;
  path.style.cssText = `fill:#fff;stroke:var(--cs-accent);stroke-width:${strokeWidth};stroke-linejoin:round;paint-order:stroke`;
  svg.append(path);
  return svg;
}

/** (x, y) が中心になるように要素を固定配置する */
function place(
  el: HTMLElement | SVGElement,
  x: number,
  y: number,
  width: number,
  height: number,
): void {
  el.style.cssText = `position:fixed;left:${x - width / 2}px;top:${y - height / 2}px;width:${width}px;height:${height}px;pointer-events:none`;
}

/** アニメーションを再生し、終わったら要素を消す */
function playAndRemove(
  el: Element,
  keyframes: Keyframe[],
  duration: number,
  easing: string,
): void {
  const animation = el.animate(keyframes, {
    duration,
    easing,
    fill: "forwards",
  });
  animation.onfinish = () => el.remove();
}
