import type { Fixture } from "../../fixture.ts";

export default {
  description: "R17: div#CloseButton > img（親の id だけがヒント）",
  viewport: { width: 390, height: 760 },
  targets: ["#CloseButton"],
} satisfies Fixture;
