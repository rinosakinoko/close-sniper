import type { Fixture } from "../../fixture.ts";

export default {
  description: "B02: addEventListener だけの×（div + SVG。文字・class のヒントなし）",
  viewport: { width: 390, height: 760 },
  targets: ["#target"],
  requiresHook: true,
} satisfies Fixture;
