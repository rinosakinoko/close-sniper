import type { Fixture } from "../../fixture.ts";

export default {
  description: "R05: onclick 属性で親を display:none にする button「×」（中身は iframe）",
  viewport: { width: 390, height: 760 },
  targets: [".wbtn_parts_pc"],
} satisfies Fixture;
