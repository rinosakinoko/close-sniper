# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: tests/detection/detection.test.ts >> ng-x-like-btn
- Location: tests/detection/detection.test.ts:23:3

# Error details

```
Error: expect(received).toEqual(expected) // deep equality

- Expected  - 1
+ Received  + 4

  Object {
-   "extra": Array [],
+   "extra": Array [
+     "<button type=\"button\" class=\"disclosed-toggle\">詳細</button>",
+     "<a href=\"#\" id=\"enclosed-files\">添付</a>",
+   ],
    "missed": Array [],
  }
```

# Page snapshot

```yaml
- generic [ref=e1]:
  - button "詳細" [ref=e2]
  - link "クローゼット" [ref=e3] [cursor=pointer]:
    - /url: "#"
  - link "添付" [ref=e4] [cursor=pointer]:
    - /url: "#"
```

# Test source

```ts
  1  | import { test, expect } from "@playwright/test";
  2  | import fs from "node:fs";
  3  | import path from "node:path";
  4  | import { pathToFileURL } from "node:url";
  5  | import type { Fixture } from "./fixture.ts";
  6  | 
  7  | declare global {
  8  |   interface Window {
  9  |     CS: { findCloseCandidatesDeep(): { elem: Element }[] };
  10 |   }
  11 | }
  12 | 
  13 | const root = path.resolve("tests/detection/fixtures");
  14 | 
  15 | const names = fs
  16 |   .readdirSync(root, { withFileTypes: true })
  17 |   .filter((d) => d.isDirectory())
  18 |   .map((d) => d.name);
  19 | 
  20 | for (const name of names) {
  21 |   const dir = path.join(root, name);
  22 | 
  23 |   test(name, async ({ page }) => {
  24 |     const mod = (await import(
  25 |       pathToFileURL(path.join(dir, "expected.ts")).href
  26 |     )) as { default: Fixture };
  27 |     const spec = mod.default;
  28 | 
  29 |     // 消し忘れた外部通信を止める
  30 |     await page.route(/^https?:/, (route) => route.abort());
  31 | 
  32 |     await page.setViewportSize(spec.viewport);
  33 |     await page.goto(pathToFileURL(path.join(dir, "index.html")).href);
  34 |     await page.addScriptTag({ path: ".tmp/test-core.js" });
  35 | 
  36 |     const r = await page.evaluate((selectors) => {
  37 |       const found = window.CS.findCloseCandidatesDeep().map((c) => c.elem);
  38 |       const targets = selectors.map((s) => {
  39 |         const el = document.querySelector(s);
  40 |         if (!el) throw new Error(`targetがない: ${s}`);
  41 |         return el;
  42 |       });
  43 |       return {
  44 |         missed: selectors.filter(
  45 |           (_, i) => !found.some((e) => targets[i]?.contains(e)),
  46 |         ),
  47 |         extra: found
  48 |           .filter((e) => !targets.some((t) => t.contains(e)))
  49 |           .map((e) => e.outerHTML.slice(0, 120)),
  50 |       };
  51 |     }, spec.targets);
  52 | 
> 53 |     expect(r).toEqual({ missed: [], extra: [] });
     |               ^ Error: expect(received).toEqual(expected) // deep equality
  54 |   });
  55 | }
  56 | 
```