import type { Fixture } from "../../fixture.ts";

export default {
  description: "B06: click ではなく pointerup だけで閉じる×（div + SVG）",
  viewport: { width: 390, height: 760 },
  targets: ["#target"],
  requiresHook: true,
} satisfies Fixture;
