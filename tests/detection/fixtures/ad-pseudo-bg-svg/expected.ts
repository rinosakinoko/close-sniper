import type { Fixture } from "../../fixture.ts";

export default {
  description: "R07: 空の button に、::before の背景SVGだけで×を表示（文字・class のヒントなし）",
  viewport: { width: 390, height: 760 },
  targets: ["#ats-slider-button-16"],
} satisfies Fixture;
