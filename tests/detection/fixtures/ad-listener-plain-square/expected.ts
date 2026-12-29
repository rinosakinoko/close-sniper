import type { Fixture } from "../../fixture.ts";

export default {
  description: "B05: ただの14pxの四角 + addEventListener（見た目のヒントなし）",
  viewport: { width: 390, height: 760 },
  targets: ["#target"],
  requiresHook: true,
} satisfies Fixture;
