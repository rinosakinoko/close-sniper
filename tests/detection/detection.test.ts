import { test, expect } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import type { Fixture } from "./fixture.ts";

declare global {
  interface Window {
    CS: { findCloseCandidatesDeep(): { elem: Element }[] };
  }
}

const root = path.resolve("tests/detection/fixtures");

const names = fs
  .readdirSync(root, { withFileTypes: true })
  .filter((d) => d.isDirectory())
  .map((d) => d.name);

for (const name of names) {
  const dir = path.join(root, name);

  // 全部の例を、hookなし・ありの2通りで試す
  // 現状hookは未実装なので、hookありのテストはスキップする。実装したら、コメントアウトを外す
  for (const hook of [false /*true*/]) {
    test(`${name} (hook: ${hook ? "あり" : "なし"})`, async ({ page }) => {
      const mod = (await import(
        pathToFileURL(path.join(dir, "expected.ts")).href
      )) as { default: Fixture };
      const spec = mod.default;

      // 消し忘れた外部通信を止める
      await page.route(/^https?:/, (route) => route.abort());

      // ページ側のaddEventListenerより先に動かす必要があるので、gotoより前に登録する
      if (hook) await page.addInitScript({ path: ".tmp/hook.js" });

      await page.setViewportSize(spec.viewport);
      await page.goto(pathToFileURL(path.join(dir, "index.html")).href);
      const tag = await page.addScriptTag({ path: ".tmp/test-core.js" });

      // スクリプをは1回走らせたら、メモリ上に残っているのでscript要素を削除しておく。
      // 削除しないと、script内のcloseとかの文字が検出されてしまう恐れがあるので念のため。
      await tag.evaluate((el) => {
        el.parentNode?.removeChild(el);
      });

      const result = await page.evaluate((selectors) => {
        const found = window.CS.findCloseCandidatesDeep().map((c) => c.elem);
        const targets = selectors.map((s) => {
          const el = document.querySelector(s);
          if (!el)
            throw new Error(
              `targetがないよぉ。expected.tsかindex.htmlがミスってねぇすか？: ${s}`,
            );
          return el;
        });
        return {
          // 検出すべきなのにできなかった奴ら
          missed: selectors.filter(
            (_, i) => !found.some((e) => targets[i]?.contains(e)),
          ),
          // 検出しちゃいけないのに検出しちゃった奴ら
          extra: found
            .filter((e) => !targets.some((t) => t.contains(e)))
            .map((e) => e.outerHTML.slice(0, 120)),
        };
      }, spec.targets); // page.evaluate関数のコールバックのselectors引数にspec.targetsを渡す

      // hookが必要な例は、hookなしなら全部見つからないのが正解
      const missed = !hook && spec.requiresHook ? spec.targets : [];

      // missed(検出漏れ) が想定どおりで、extra(誤検出) が空なら正解
      expect(result).toEqual({ missed, extra: [] });
    });
  }
}
