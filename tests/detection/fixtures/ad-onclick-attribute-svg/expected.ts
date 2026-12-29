import type { Fixture } from "../../fixture.ts";

export default {
  description: "B04: onclick 属性の×（div + SVG。文字・class のヒントなし。属性なので hook がなくても分かる）",
  viewport: { width: 390, height: 760 },
  targets: ["#target"],
} satisfies Fixture;
