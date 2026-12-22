# CloseSniper Chrome/iOS版 仕様書

Dec 22, 2026 · @rinosakinoko

## 概要

CloseSniperは、押しにくい広告の閉じる(×)ボタンを見つけてハイライトし、代わりにクリックするツールです。Chrome版とiOS版は、ブックマークレット版(Lite版)をベースに次の2点で差別化します。

1. **iframe貫通**:クロスドメインの広告iframeの中まで入って、閉じるボタンを探してクリックする。
2. **listenerのみのボタン検出**:`addEventListener` をモンキーパッチして、見た目ではボタンらしくない要素も「押せる部品」として判定に使う。

### エディション比較

| 項目                            | Lite版(ブックマークレット)     | Chrome版(拡張機能)                                       | iOS版(Userscripts)                               |
| ------------------------------- | ------------------------------ | -------------------------------------------------------- | ------------------------------------------------ |
| 対象                            | スマホ・PC                     | PCのChromeのみ(Android版Chromeは拡張非対応)              | iOS Safari + Userscriptsアプリ                   |
| 配布物                          | ブックマークレット1つ          | 拡張機能1つ(hook同梱)                                    | 本体1本(必須)+ hook強化パック1本(任意)           |
| 起動                            | ブックマークをタップ           | アイコンクリック / ショートカット                        | フローティングボタン                             |
| クロスドメインiframe            | ✗                              | ✓                                                        | ✓                                                |
| 同一オリジンiframe(about:blank) | ✓(親から直接たどる)            | ✓                                                        | ✓                                                |
| listener hook                   | 起動後に登録された分だけ(任意) | ✓ 全フレームで document_start、CSPの影響なし             | トップは ✓、子フレームは注入が遅れてほぼ効かない |
| 権限                            | 不要                           | `<all_urls>`(審査で理由説明とプライバシーポリシーが必要) | Safariで「すべてのWebサイト」を許可              |

Lite版でも、起動時にモンキーパッチを当てれば、起動後に出てきた広告のlistenerは拾えます。ただし、ほとんどの広告は起動前に読み込み済みなので効果は小さく、任意機能の扱いとします。

## アーキテクチャ

`すべてのフレームに同じスクリプトを注入`し、全員がFrameAgentとして動きます。トップのフレームだけは、FrameAgentに加えてコントローラーも兼ねます。listenerのhookだけはpage worldで動かし、それ以外はcontent worldで動かします。

_Diagram: 全フレームにFrameAgent、トップだけコントローラーを兼ねる (フレームとworldごとの役割の配置)_

- トップフレーム
  - page world · hook:listenerを記録して属性を付与
  - content world
    - コントローラー · トップのみ · UI・ハイライト · 下部クリックボタン
    - FrameAgent · 全フレーム共通 · 候補探索 · クリック代行
- クロスオリジンiframe · 例:doubleclick.net
  - page world · hook(iOSは注入が遅れほぼ無効)
  - content world
    - FrameAgent · 自フレームと同一オリジンの · 子孫を探索して報告 · クリック命令を受けて実行
- about:blank iframe(親と同一オリジン) · スクリプトは注入されない。親のFrameAgentが · contentDocumentから直接探索する。 · hookは親が挿入時に伝播させる。
- 報告:候補の座標とスコア。親がiframeの位置を足して上へリレーする。
- 命令:検索開始・終了・クリック。Chromeはbackground経由、iOSはpostMessage+偽造対策。
- page world → FrameAgent: 属性を読む
- page world → FrameAgent
- FrameAgent → FrameAgent: 報告
- FrameAgent → FrameAgent: 命令
- FrameAgent → about:blank iframe(親と同一オリジン): 直接探索

| 役割           | 置き場所                                    | world   | 仕事                                                                                                   |
| -------------- | ------------------------------------------- | ------- | ------------------------------------------------------------------------------------------------------ |
| FrameAgent     | 全フレーム                                  | content | 自フレームと同一オリジンの子孫フレームから候補を探す。クリックを代行する。子フレームの報告をリレーする |
| コントローラー | トップのみ                                  | content | 検索の開始・終了を指示する。候補をハイライトし、下部ボタンのUIを出す                                   |
| hook           | 全フレーム(about:blankの子へは挿入時に伝播) | page    | `addEventListener` と `onclick` を横取りし、要素に `data-cs-listener` を付ける                         |

- フレームの中のやり取りにはメッセージを使いません。hookからFrameAgentへはDOMの属性で、コントローラーから同じフレームのFrameAgentへは関数呼び出しで伝えます。
- フレームどうしのやり取りだけが通信になります(「通信とセキュリティ」を参照)。
- 役割は起動時に `window === window.top` で判定します。子フレームではコントローラーとUIの初期化を行いません。

## 探索からクリックまでの流れ

FrameAgentは常に待機していて、コントローラーの号令で動き出します。候補は「FrameAgentが自分で見つけたもの」だけで、コントローラーは候補のidを指定してクリックを頼みます。

1. ユーザーが検索モードを開始する(Chrome:アイコンかショートカット、iOS:フローティングボタン)。
2. コントローラーが全フレームのFrameAgentに「検索開始」を伝える。
3. 各FrameAgentが、自分のフレームと同一オリジンの子孫フレームから候補を探し、スコアを付ける。
   - スコアはヒューリスティクス(サイズ、四隅への配置、`×` やSVGの形、`cursor: pointer` など)が中心で、`data-cs-listener` があれば加点する。
   - 候補ごとに `crypto.randomUUID()` でidを振り、`id → WeakRef<Element>` のマップに保存する。
4. FrameAgentが候補(id、スコア、矩形)を親フレームへ報告する。親はiframeの位置を足して、さらに上へリレーする。
5. コントローラーが、トップ基準の座標に揃った候補をハイライトする。候補が複数あれば選択できるようにし、画面下部にクリックボタンを出す。
6. ユーザーがボタンを押すと、コントローラーはその候補を持つフレームのFrameAgentへ、idを指定したクリック命令を送る。
7. FrameAgentはクリックの直前に「まだDOMにあるか」「まだ見えているか」を確認してから `click()` し、結果(成功 / 消えていた)を返す。
8. コントローラーが結果を表示し、「検索終了」を伝える。各FrameAgentは候補のマップを破棄する。

検索を始めたあとに追加されたiframeは対象にしません。ユーザーが狙っていたものではない可能性が高く、もう一度検索モードにすれば拾えるからです。

> イメージ:コントローラー「血眼で探せやオラァ」→ iframe「閉じるボタン見つけたで!スコアと座標もあるで」→ コントローラー「座標変換して光らせるで!ほんならクリックして!!」→ iframe「おっしゃクリックしたで!」→ コントローラー「でゅえーい」

## フレーム横断

フレームの探し方は、子フレームのオリジンによって2通りに分かれます。どちらも最終的には、座標をトップ基準に変換してコントローラーへ届けます。

| 子フレームの種類                                | 誰が探すか                                                | 届け方                                                        |
| ----------------------------------------------- | --------------------------------------------------------- | ------------------------------------------------------------- |
| 同一オリジン(about:blank、srcdoc、同じドメイン) | 親フレームのFrameAgentが `contentDocument` から直接たどる | 親のFrameAgentの候補としてまとめて報告する                    |
| クロスオリジン                                  | そのフレームのFrameAgent                                  | postMessageで親へ報告し、親が位置を足してさらに上へリレーする |

### 同一オリジンの子孫を直接たどる

```ts
function* walkDocs(doc: Document, offsetX = 0, offsetY = 0) {
  yield { doc, offsetX, offsetY };
  for (const f of doc.querySelectorAll("iframe")) {
    let child: Document | null = null;
    try {
      child = f.contentDocument;
    } catch {}
    if (!child) continue; // クロスオリジン → そのフレームのFrameAgentに任せる
    const r = f.getBoundingClientRect();
    yield* walkDocs(
      child,
      offsetX + r.left + f.clientLeft,
      offsetY + r.top + f.clientTop,
    );
  }
}
```

「中に入れるか」は `contentDocument` が取れるかどうかだけで判定します。`location.href === "about:blank"` で判定するのはやめます。親が `document.open()` / `document.write()` で中身を書き込むと、iframeのURLは親のURLに変わるので、広告枠の多くを取りこぼすためです。

### クロスオリジンの子はバケツリレー

- どのiframe要素から届いたかは `event.source === iframe.contentWindow` で特定する。
- 届いた矩形に、そのiframeの `getBoundingClientRect()`、border(`clientLeft` / `clientTop`)、paddingを足してから上へ送る。
- 孫フレームの報告も同じように各階層で位置が足されるので、トップに届いた時点でトップ基準の座標になっている。
- iframeにCSSの `transform` や `zoom` がかかっていると単純な足し算ではずれるが、初期実装では対応しない。

## 通信とセキュリティ

postMessageはページのスクリプトからも見えて、偽造もできます。そのため「偽造を防ぐ」のではなく、「偽造されても実害がない」設計にします。この方式はChrome版とiOS版で共通です。Chrome版ではさらに、命令の経路を安全なものに差し替えます。

### 共通の偽造対策(必須)

- FrameAgentは自分で見つけた候補しかクリックしない。命令で受け取るのは候補のidだけで、セレクタや座標は受け付けない。
- 候補のidは `crypto.randomUUID()` で生成するので推測できない。
- クリック命令を受け付けるのは検索モード中だけ。検索が終わったらマップを破棄する。
- 命令は親フレームからのものだけ受け付ける(`event.source === window.parent`)。
- メッセージには識別キーを付けて、関係ないメッセージは無視する。

これらを守れば、悪意のあるページにできるのは「FrameAgent自身が×ボタンと判定したものを、検索中に押させる」か「偽のハイライトを出す」程度に限られます。

### content world同士でも対策が要る理由

worldの仕切りが分けるのはJSの変数や関数だけで、postMessageは守りません。postMessageはwindowに `message` イベントを届ける仕組みで、そのイベントは両方のworldのlistenerに届きます。そのため、FrameAgentもコントローラーもcontent worldにいても、ページのスクリプト(広告iframeの中の広告スクリプトを含む)は報告を読めますし、偽の報告や命令を送ることもできます。content worldの中で閉じた通信路はChromeの `chrome.runtime` だけで、iOSのuserscriptにはありません。

| 攻撃                             | 結果                                                                                                                                   |
| -------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| 偽の報告を送る                   | 偽のハイライトが出るだけ。クリック命令は報告元のフレームへ送られるが、そのフレームのFrameAgentはそのidを知らないので何もクリックしない |
| 偽のクリック命令を送る           | FrameAgentは自分が見つけた候補のidしか受け付けず、idは推測できない                                                                     |
| 報告を覗き見る                   | ×ボタンの位置とスコアが分かるだけで、個人情報は流れない                                                                                |
| 検索中に、覗き見たidで命令を送る | FrameAgent自身が×ボタンと判定した要素がクリックされるだけ(広告が閉じる)                                                                |

上の4つのルールで被害はこの範囲に収まるので、署名や暗号化は行いません。

### 経路

| メッセージ | 内容                                 | Chrome版                                                              | iOS版                             |
| ---------- | ------------------------------------ | --------------------------------------------------------------------- | --------------------------------- |
| 命令       | 検索開始・検索終了・クリック(id)     | background から `chrome.tabs.sendMessage` で `frameId` を指定して送る | postMessageで親から子へリレーする |
| 報告       | 候補のid・スコア・矩形、クリック結果 | postMessageで子から親へリレーする                                     | 同左                              |

通信部分は `Transport` インターフェースで抽象化し、core と ui はプラットフォーム共通にします。

```ts
interface Transport {
  broadcast(msg: Command): void; // 検索開始・終了
  sendTo(frame: FrameRef, msg: Command): void; // クリック命令
  onReport(cb: (r: Report) => void): void; // 候補の報告(リレー済み)
}
// LocalTransport:     トップのコントローラー ⇔ 同じフレームのFrameAgent(関数呼び出し)
// ExtensionTransport: 命令はruntime経由、報告はpostMessageのリレー
// UserscriptTransport: 命令も報告もpostMessageのリレー
```

## listener hook

hookはpage worldで `addEventListener` を横取りし、click系のlistenerが付いた要素に属性で印を付けます。FrameAgentは探索のときにその属性を読むだけで、hookとメッセージのやり取りはしません。listenerの有無はスコアの加点要素の一つで、hookが効かなくても本体は動きます。

### 仕組み

すべての要素は、プロトタイプチェーンをたどって同じ `EventTarget.prototype.addEventListener` を使います。そこを「記録してから本物を呼ぶ関数」に差し替えると、ページの動作を変えずに登録を横取りできます(モンキーパッチ)。

### 本体とhookの約束

```ts
// shared/contract.ts(両方のビルドから参照する)
export const ATTR_LISTENER = "data-cs-listener"; // listenerが付いた要素
export const ATTR_HOOK_ACTIVE = "data-cs-hook"; // hookが起動したら <html> に付ける
```

属性名は固定します。意味を変えるときは、名前を変えるか値にバージョンを入れて、古い組み合わせでも壊れないようにします。本体は `ATTR_HOOK_ACTIVE` を見て、UIに「強化パック: ON」を出せます。

### hookの仕事

1. **自分のフレーム**:読み込みの直前(document_start)に次の2つを差し替える。
   - `EventTarget.prototype.addEventListener`
   - `HTMLElement.prototype` の `onclick` setter(`el.onclick = fn` は addEventListener を通らないため)
2. **同一オリジンの子フレーム**:`appendChild` / `insertBefore` / `replaceChild` / `append` / `prepend` / `before` / `after` / `replaceWith` もフックし、iframeが挿入された瞬間にその `contentWindow` へ同じパッチを同期的に当てる。広告スクリプトは挿入の直後に `document.write` することが多く、MutationObserverでは間に合わないため。

インライン属性の `onclick="..."` は、FrameAgentが `hasAttribute("onclick")` で判定します。

```ts
// hook/install.ts(page world)
const TYPES = new Set([
  "click",
  "pointerdown",
  "pointerup",
  "mousedown",
  "mouseup",
  "touchstart",
  "touchend",
]);
const hooked = new WeakSet<Window>();

export function install(win: Window & typeof globalThis) {
  if (hooked.has(win)) return;
  hooked.add(win);
  win.document.documentElement?.setAttribute(ATTR_HOOK_ACTIVE, "1");

  // ① addEventListener
  const origAdd = win.EventTarget.prototype.addEventListener;
  win.EventTarget.prototype.addEventListener = function (
    type,
    listener,
    options,
  ) {
    if (TYPES.has(type) && (this as Node)?.nodeType === 1)
      (this as Element).setAttribute(ATTR_LISTENER, "");
    return origAdd.call(this, type, listener, options);
  };

  // ② onclick setter
  const desc = Object.getOwnPropertyDescriptor(
    win.HTMLElement.prototype,
    "onclick",
  )!;
  Object.defineProperty(win.HTMLElement.prototype, "onclick", {
    ...desc,
    set(v) {
      if (v) this.setAttribute(ATTR_LISTENER, "");
      desc.set!.call(this, v);
    },
  });

  // ③ iframe挿入時に子へ伝播
  const NP = win.Node.prototype;
  for (const name of ["appendChild", "insertBefore", "replaceChild"] as const) {
    const o = NP[name] as Function;
    (NP as any)[name] = function (...args: any[]) {
      const r = o.apply(this, args);
      propagate(args[0]);
      return r;
    };
  }
  // append / prepend / before / after / replaceWith も同様にラップする
}

function propagate(node: unknown) {
  if (!(node instanceof Object) || !("nodeType" in node)) return;
  const n = node as Element;
  const frames =
    n.nodeName === "IFRAME" ? [n] : (n.querySelectorAll?.("iframe") ?? []);
  for (const f of frames as Iterable<HTMLIFrameElement>) {
    try {
      const w = f.contentWindow as any;
      if (w && w.document) install(w);
    } catch {} // クロスオリジンは触れない
  }
}
```

### 限界

| 限界                           | 理由                                                                       | 対応                                                                |
| ------------------------------ | -------------------------------------------------------------------------- | ------------------------------------------------------------------- |
| 先に仕込まないと効かない       | 差し替える前に登録されたlistenerは記録されない                             | document_start で注入する。iOSの子フレームは間に合わない前提        |
| イベント委譲は見分けられない   | listenerが `document` などに1つ付くだけ                                    | ヒューリスティクスで判定する                                        |
| 退避済みの参照はすり抜ける     | ページが差し替え前に `addEventListener` を変数に取っている                 | 対応しない                                                          |
| 改ざんを検知されることがある   | `Function.prototype.toString` でネイティブ関数かを確かめるスクリプトがある | 広告ではまれなので経過観察                                          |
| 属性がページに見える           | `setAttribute` はページのMutationObserverにも届く                          | 問題になったら WeakSet + CustomEvent で問い合わせる方式に切り替える |
| 全ページ・全フレームで常駐する | hookは検索していないときも動く                                             | フック内の処理は型のチェックと属性付けだけにする                    |

## プラットフォーム別の構成

Chrome版は1つの拡張機能にhookと本体を同梱し、常に有効にします。iOS版は本体(必須)とhook強化パック(任意)の2本のuserscriptに分けます。Userscriptsアプリでは1本につきworldを1つしか選べないためです。

### Chrome版(manifest)

```json
{
  "manifest_version": 3,
  "name": "CloseSniper",
  "version": "0.1.0",
  "action": { "default_title": "CloseSniper" },
  "background": { "service_worker": "background.js", "type": "module" },
  "host_permissions": ["<all_urls>"],
  "commands": {
    "_execute_action": { "suggested_key": { "default": "Alt+X" } }
  },
  "content_scripts": [
    {
      "matches": ["<all_urls>"],
      "js": ["hook.js"],
      "run_at": "document_start",
      "all_frames": true,
      "match_origin_as_fallback": true,
      "world": "MAIN"
    },
    {
      "matches": ["<all_urls>"],
      "js": ["frame-agent.js"],
      "run_at": "document_idle",
      "all_frames": true,
      "match_origin_as_fallback": true
    }
  ]
}
```

- `world: "MAIN"` はブラウザが直接ページ側のworldで実行するので、CSPが厳しいサイトでもブロックされない。
- `match_origin_as_fallback` を付けると、about:blank や srcdoc のiframeにも注入できる。
- コントローラーとUIを子フレームに読み込ませたくなければ、`controller.js` を切り出して `all_frames: false` で追加する(ソースは共通でエントリーだけ分ける)。
- Chrome Web Storeの審査では、`<all_urls>` の理由説明とプライバシーポリシーが必要。「データを外部に送信しない」と明記する。

### iOS版(Userscriptsアプリ)

本体:

```js
// ==UserScript==
// @name         CloseSniper
// @match        *://*/*
// @run-at       document-end
// @inject-into  content
// ==/UserScript==
```

hook強化パック:

```js
// ==UserScript==
// @name         CloseSniper Hook (強化パック)
// @match        *://*/*
// @run-at       document-start
// @inject-into  page
// @grant        none
// ==/UserScript==
```

- `@noframes` を付けないので、iframeの中でも実行される。
- hookで `@grant` に値を書くと `@inject-into` が content に戻されるので、`none` にする。
- pageへの注入は `<script>` を差し込む方式なので、CSPが厳しいサイトではhookだけが動かない。本体は影響を受けない。
- Safariの設定で、Userscriptsを「すべてのWebサイト」で許可してもらう。

## ディレクトリ構成とビルド

core・ui・hookは全エディションで共通にし、エントリーファイルだけをプラットフォームごとに分けます。ビルドはこれまでどおりesbuildだけで行い、エントリーごとに出力します。

```
close-sniper/
├─ src/
│  ├─ shared/contract.ts      # 属性名など、本体とhookの約束
│  ├─ core/                   # 候補探索・スコアリング・座標変換
│  ├─ ui/                     # ハイライト・下部ボタン(Shadow DOMで包む)
│  ├─ transport/              # Local / Extension / Userscript
│  ├─ hook/                   # page world 用
│  └─ entries/
│     ├─ bookmarklet.ts        # Lite版
│     ├─ chrome-background.ts
│     ├─ chrome-frame-agent.ts # 全フレーム:FrameAgent、トップならコントローラーも起動
│     ├─ chrome-hook.ts
│     ├─ ios-main.user.ts
│     └─ ios-hook.user.ts
├─ extension/manifest.json
└─ build.mjs                  # esbuildでエントリーごとに出力。userscriptはヘッダーをbannerで付ける
```

エントリーの役割は起動時に決めます。

```ts
// entries/ios-main.user.ts
const isTop = window === window.top;
const agent = startFrameAgent(transport); // 全フレーム共通
if (isTop) startController(agent, transport); // トップだけ追加
```

- 二重注入に備えて、`window.__closeSniperLoaded` のようなフラグで一度だけ起動する。
- 多言語対応は、Chrome版なら `_locales/` で実現できるので、言語ごとにビルドを分けなくてよい。

## iOSでの検証結果

2026年12月21日に、iPhoneのSafari + Userscriptsアプリで検証スクリプト(cs-frame-test v0.1〜v0.3)を動かしました。クロスドメインiframeへの貫通、トップでの document-start、トップとabout:blankの枠でのhookが使えることを確認し、iOS版を作れることが分かりました。

| 検証項目                             | 確かめ方                                 | 結果                                                                         |
| ------------------------------------ | ---------------------------------------- | ---------------------------------------------------------------------------- |
| クロスドメインiframeに入れるか       | 各フレームのスクリプトがトップへ報告する | ✓ 8件(doubleclick.net、youtube.com、google.com)                              |
| document-startで動けるか             | 実行開始時の `document.readyState`       | トップは ✓ `loading`。子フレームは `interactive` / `complete` で注入が遅れる |
| hookが効くか(トップ)                 | 自分以外のlistenerを捕まえた件数         | ✓ 23件前後                                                                   |
| hookが効くか(クロスオリジンの子)     | 同上                                     | 8フレーム中1つ(youtube.com)だけ。広告のiframeは0件                           |
| 同一オリジンのiframeに親から入れるか | `contentDocument` にアクセスできるか     | ✓ blankの枠9 / 9                                                             |
| about:blankの枠にhookを伝えられるか  | 挿入時パッチとMutationObserverの比較     | ✓ 挿入時パッチは21枠に当たりlistener 5件。MutationObserverは1枠、0件         |

- 最初の「top=content」は誤判定でした。Userscriptsアプリは closed Shadow DOM の中に `<script>` を差し込むので、`document.currentScript` が `null` になります。worldの判定は、「自分以外のlistenerを捕まえられたか」という結果で行います。
- クロスオリジンの広告iframeの中は、iOSではヒューリスティクスだけで判定します。
- 挿入時パッチの枠数(21)が今あるiframeの数より多いのは、累計で数えているためです。広告のローテーションで消えた枠や、移動前のURL付きiframeも含まれます。

## 既知の制約・未決事項・実装フェーズ

### 既知の制約

- Android版Chromeは拡張機能に対応していない。スマホ向けはiOS版とLite版が担当する。
- iOSでは、子フレームへの注入が遅れるので、クロスオリジンの広告iframeの中ではhookがほぼ効かない。
- iOSの本体は、about:blank / srcdoc のiframeには注入されない。親フレームからたどることでカバーする。
- iframeに `transform` / `zoom` がかかっていると座標がずれる(初期実装では対応しない)。
- `click()` で発生するイベントは `isTrusted: false` なので、それを確かめる広告は閉じられない。Lite版と同じ制約。

### 未決事項

- [ ] Chrome版で、コントローラーを `controller.js` として切り出すかどうか
- [ ] Lite版にも起動時のモンキーパッチを入れるかどうか
- [ ] hookの印を属性のままにするか、WeakSet + CustomEvent に切り替えるか(実際のサイトで問題が出たら)
- [ ] Chrome版で子フレームのhookが実際に効くかの検証(iOS用の検証スクリプトを流用できる)

### 実装フェーズ

1. **共通基盤**:`shared/contract.ts`、`Transport` インターフェースと `LocalTransport`、Lite版のcoreとuiの移植。
2. **iOS版(トップのみ)**:FrameAgentとコントローラーをトップで動かし、同一オリジンの子孫を直接たどる。userscript用のesbuildビルド。
3. **iOS版(フレーム横断)**:`UserscriptTransport`、報告のリレーと座標変換、偽造対策。
4. **hook強化パック**:`install()` と挿入時の伝播、本体での加点。
5. **Chrome版**:manifest、background、`ExtensionTransport`、ストア申請の準備。

## 用語解説

### world(isolated world)

拡張機能やuserscriptのコードは、ページのJavaScriptとは別の「世界」で実行されます。家(DOM)は共有しているけれど、住んでいる部屋(JSの変数や関数)は別々、というイメージです。

- content world と page world の変数や関数は別物で、原則として互いに干渉できない。ページが拡張機能の権限やデータを乗っ取れないようにするための仕切り。
- DOMは両方から読み書きできる。そのため、content worldで `EventTarget.prototype` を書き換えても自分のコピーが変わるだけで、ページのlistenerは捕まえられない。
- Chromeではcontent worldを ISOLATED、page worldを MAIN と呼ぶ([公式ドキュメント](https://developer.chrome.com/docs/extensions/develop/concepts/content-scripts?hl=ja))。
- userscriptがどちらで動くかは `@inject-into` で決まる。Userscriptsアプリで指定しない場合は `auto`(まずpageを試す)。
- どのiframeに入れるかと、どのworldで動くかは別の話。フレームごとにpage worldとcontent worldが1組ずつある。

### page注入

ページ側のworldでコードを動かすことです。hookはこれでないと効きません。

| 環境              | やり方                                            | CSPの影響                                                 |
| ----------------- | ------------------------------------------------- | --------------------------------------------------------- |
| Chrome拡張        | content_scripts に `"world": "MAIN"` を指定する   | 受けない(ブラウザが直接実行する)                          |
| Userscriptsアプリ | `@inject-into page`(`@grant none` と組み合わせる) | 受ける(closed Shadow DOMの中に `<script>` を差し込む方式) |

`@inject-into` の値:`content` は自分専用のworld、`page` はページのworld、`auto` はまずpageを試して、だめならcontentに切り替える。

page注入の代償は次の3つです。

- ページから見えるので、覗かれたり壊されたりし得る。
- CSPでブロックされることがある(Userscriptsの場合)。
- GM API が使えない。

### document_start / document-start

ページのHTMLを読み始めた直後、ページ自身のスクリプトより前に実行する指定です。hookを先に仕込むために使います。

- Chrome拡張:`"run_at": "document_start"`。`all_frames: true` なら子フレームでも同じタイミングで動く。
- Userscriptsアプリ:`@run-at document-start`。トップでは効くが、子フレームでは注入が遅れる(検証済み)。

### about:blankのiframe

URLから読み込まず、親があとから `document.write` やDOM操作で中身を流し込むiframeです。器だけ先に作っておいて、中身を後から注入するイメージです。

```html
<iframe src="about:blank"></iframe>
```

- 作った親のオリジンを引き継ぐので、同じオリジンの親から `contentDocument` で中を触れる。トップに限らず、そのiframeを作った親フレームが扱う。
- 中身は純粋にローカルとは限らず、納めた広告が外部の画像やスクリプトを読み込むこともある。
- `src` がない、空文字、`about:blank` のどれでも初期状態は about:blank。ただし親が `document.open()` で書き込むと、iframeの `location.href` は親のURLに変わる。そのため判定は `location.href` ではなく、`contentDocument` が取れるかどうかで行う。

```js
// 親から中に入れるiframeを集める(about:blank、srcdoc、同一ドメインをすべて含む)
const accessibleIframes = [...document.querySelectorAll("iframe")].filter(
  (f) => {
    try {
      return f.contentDocument !== null;
    } catch {
      return false; // クロスオリジンやsandbox制限では例外になる
    }
  },
);
```

---

# 進め方アドバイス

PCのChromeで作ってデバッグし、iPhoneでは動作確認する、という順番をおすすめします。仕様書のフェーズでは iOS版を先にしていましたが、Macがないので、iPhoneの Safari では DevTools が使えません。console も見られない環境でフレーム間通信をデバッグするのはかなり大変です。そこで、ロジックは全部 Chrome の DevTools が使える環境で固めてから、iOS向けにビルドするほうが早く進みます。

## 実装の順番

| #   | やること                                                                                                                            | 終わったと言える状態                                                                       |
| --- | ----------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| 0   | **リポジトリの整理**:`shared/` `core/` `ui/` `transport/` `entries/` に分け、`build.mjs` で複数のエントリーをビルドできるようにする | 今のブックマークレットが、新しい構成から前と同じように動く                                 |
| 1   | **テスト用ページを作る**(下で詳しく説明)                                                                                            | 手元で、検証したいケースを全部再現できる                                                   |
| 2   | **core の改修**:`walkDocs` での探索、候補へのランダムid、`WeakRef` のマップ、クリック直前の再確認                                   | テストページのトップと about:blank の枠にある×ボタンを検出できる                           |
| 3   | **Transport と LocalTransport**:Controller と FrameAgent を分け、関数呼び出しでつなぐ                                               | ブックマークレットが Controller と FrameAgent の構成で動く(フレームを越える通信はまだなし) |
| 4   | **Chrome拡張(トップのみ)**:手元のフォルダから拡張を読み込んで、content script で動かす                                              | 拡張から起動して、トップのページで×ボタンを閉じられる                                      |
| 5   | **フレーム横断**:postMessage を使う Transport、報告のリレーと座標変換、偽造対策のルール                                             | テストページのクロスオリジンiframe(入れ子も含む)の×ボタンが正しい位置で光り、閉じられる    |
| 6   | **hook**:`install()`、挿入時の伝播、約束した属性名、スコアの加点                                                                    | listener しか持たない×ボタンのスコアが上がる                                               |
| 7   | **iOS版のビルド**:ヘッダーを付けて userscript を2本出力し、iPhone で確認                                                            | iPhone でテストページと実際のサイトの両方で動く                                            |
| 8   | **Chrome版の仕上げ**:background を使う `ExtensionTransport`、ショートカット、ストア申請の準備                                       | ストアに申請できる                                                                         |
| 9   | **実際のサイトでスコアを調整**                                                                                                      | よく行くサイトで、誤検出と見逃しが許容できる範囲に収まる                                   |

ポイントは、5 で作る postMessage の Transport を **Chrome版でも最初はそのまま使う**ことです。iOS版でも同じものを使うので、Chromeで動けばそのままiOSでも動く可能性が高くなります。runtime 経由の通信は、8 で上乗せすれば十分です。

## 1. テスト用ページ

一番効果が大きいのがこれです。実際の広告は毎回中身が変わるので、再現できるテスト場がないとデバッグできません。

```
test-harness/
├─ top/index.html        # localhost:8000
│   ├─ 普通の × ボタン(<button>)
│   ├─ listenerだけの × (<div> + addEventListener)
│   ├─ onclick プロパティの ×
│   ├─ about:blank iframe(document.write で × を流し込む)
│   └─ iframe src="http://localhost:8001/ad.html"
└─ ad/ad.html            # localhost:8001(ポートが違うのでクロスオリジン扱い)
    ├─ × ボタン
    └─ さらに iframe(入れ子のテスト用)
```

- ポートを変えるだけでクロスオリジンになるので、`npx serve` などを2つ起動すれば手元で試せます。
- 7 で iPhone から試すときは、このページを Cloudflare Pages などに2つのドメインで置いてください(例:`top.pages.dev` と `ad.pages.dev`)。

## iPhone でのデバッグ

iPhone では console が見られないので、検証スクリプトと同じように **画面に出すデバッグ用パネル**を最初から ui に入れておくと楽です。`__DEV__` のときだけ表示して、受け取った報告やエラーをそこに出すようにします。

まずは 0 と 1 から始めるのがよいと思います。テスト用ページのHTMLを作りましょうか? 仕様書の「実装フェーズ」も、この順番に書き換えておきます。
