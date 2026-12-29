import type { Fixture } from "../../fixture.ts";

export default {
  description: "B03: onclick プロパティだけの×（div + SVG。文字・class のヒントなし）",
  viewport: { width: 390, height: 760 },
  targets: ["#target"],
  requiresHook: true,
} satisfies Fixture;
