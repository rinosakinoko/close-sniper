#!/usr/bin/env node
// CloseSniper テストハーネス用の静的サーバー(依存パッケージなし)
//
//   node test-harness/serve.mjs                 # 127.0.0.1 の 8000 / 8001 / 8002 で起動
//   node test-harness/serve.mjs --host 0.0.0.0  # 同じLANの iPhone からも開けるようにする
//   node test-harness/serve.mjs --ports 9000,9001,9002
//
// 3つのポートはどれも test-harness/ を丸ごと配信します。ポートが違えばオリジンが違うので、
//   :8000 → トップ(/top/)
//   :8001 → 広告フレーム(/ad/ad.html)
//   :8002 → 入れ子用の2つ目の広告オリジン
// として使います。
//
// おまけ: /__cs/lite.js と /__cs/quick.js で、dist/dev/bookmarklet/ にあるブックマークレットを
// デコードして普通のJSとして返します(ハーネスの「Lite版を起動」ボタン用。読むだけで書き込みはしません)。

import http from "node:http";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const DIST_BML = path.resolve(ROOT, "../dist/dev/bookmarklet");

const args = process.argv.slice(2);
const opt = (name, def) => {
  const i = args.indexOf(name);
  return i >= 0 && args[i + 1] ? args[i + 1] : def;
};
const HOST = opt("--host", "127.0.0.1");
const PORTS = opt("--ports", "8000,8001,8002")
  .split(",")
  .map((p) => Number(p.trim()))
  .filter(Boolean);

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".md": "text/plain; charset=utf-8",
};

function send(res, status, body, type = "text/plain; charset=utf-8") {
  res.writeHead(status, {
    "Content-Type": type,
    "Cache-Control": "no-store",
  });
  res.end(body);
}

function serveBookmarklet(name, res) {
  if (!/^(lite|quick)$/.test(name)) return send(res, 404, "not found");
  const file = path.join(DIST_BML, `close-sniper-${name}.txt`);
  fs.readFile(file, "utf8", (err, txt) => {
    if (err)
      return send(
        res,
        404,
        `// ${file} がありません。先に npm run dev を実行してください。\n` +
          `console.warn("[harness] bookmarklet not built: ${name}");`,
        MIME[".js"],
      );
    let code = txt.trim().replace(/^javascript:/, "");
    try {
      code = decodeURIComponent(code);
    } catch {
      // エンコードされていない場合はそのまま返す
    }
    send(res, 200, code, MIME[".js"]);
  });
}

function handler(req, res) {
  const url = new URL(req.url, "http://localhost");
  let pathname = decodeURIComponent(url.pathname);

  const bml = pathname.match(/^\/__cs\/([a-z]+)\.js$/);
  if (bml) return serveBookmarklet(bml[1], res);

  if (pathname.endsWith("/")) pathname += "index.html";
  const file = path.resolve(ROOT, "." + pathname);
  if (!file.startsWith(ROOT + path.sep)) return send(res, 403, "forbidden");

  fs.stat(file, (err, st) => {
    if (err) return send(res, 404, "not found: " + pathname);
    if (st.isDirectory()) {
      res.writeHead(301, { Location: pathname + "/" });
      return res.end();
    }
    const type = MIME[path.extname(file)] ?? "application/octet-stream";
    res.writeHead(200, { "Content-Type": type, "Cache-Control": "no-store" });
    fs.createReadStream(file).pipe(res);
  });
}

for (const port of PORTS) {
  http
    .createServer(handler)
    .on("error", (e) => {
      console.error(`[harness] :${port} を開けませんでした: ${e.message}`);
      process.exitCode = 1;
    })
    .listen(port, HOST);
}

const hosts =
  HOST === "0.0.0.0"
    ? Object.values(os.networkInterfaces())
        .flat()
        .filter((i) => i && i.family === "IPv4" && !i.internal)
        .map((i) => i.address)
        .concat("localhost")
    : [HOST === "127.0.0.1" ? "localhost" : HOST];

console.log("CloseSniper test harness");
for (const h of hosts) {
  console.log(`  トップ      http://${h}:${PORTS[0]}/top/`);
}
console.log(`  広告オリジン :${PORTS.slice(1).join(" / :")}(トップのページから自動で読み込まれます)`);
console.log("  Ctrl+C で終了");
