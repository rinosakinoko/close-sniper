# chrome/userscript メモ

```bash
cd dist/chrome && zip -r ../close-sniper-chrome.zip .
```

## 概要

- iframe貫通: 一番上のフレームにしかコントローラーを作らず、iframe内には閉じるボタン探すロジックとクリック代行(スパイ)を入れる。コントローラーとスパイはpostMessageで通信する。両方content worldで動かす。
- eventListenerだけで作成さたボタンも検出する: page worldにフックを仕掛ける。これはcontent worldからは見えないので、page worldにスクリプトを注入する必要がある。

## Lite版との違い

- クロスドメインのiframeも貫通して検出/閉じることができる
  - これが一番の違い
- eventListnerをモンキーパッチして、判定精度を上げる

> [!NOTE]
> 今思ったけど、Lite版もモンキーパッチしてもいいかも？ページ開いた直後には効かないけど、Lite版を起動したあとに出てきた広告のeventListenerは拾えそう？？

## iframe貫通

- コントローラーは一番上のwindowにしか作らない
- 各iframeには閉じるボタン探すロジックとクリック代行(スパイ)を入れる
- コントローラーとスパイはpostMessageで通信する
- ~~コントローラーの起動と破棄のタイミングで必ずスパイも起動と破棄を行う。iframeが増えたらスパイも増やす。iframeが消えたらスパイも消す。~~
  - all_frames:true で content_script を実行することで、chrome側が勝手にiframeの増減に応じてスパイを起動・破棄してくれるっぽい。うれちい
  - コントローラーが検索モードになったら、全体にブロードキャストして検索開始を通知する。感じで。
  - 検索中にiframeが増えても一旦は気にしないことにする。もう一回検索モードにしてもらう感じにする。検索モードにした後から出てきたiframeはユーザーとしても狙ってるわけないし、refreshで再度検出される余地があるので。

1. コントローラー「血眼で探せやオラァ」
2. iframe「閉じるボタン見つけたで！スコアと座標もあるで」
3. コントローラー「座標変換して光らせるで！ほんならクリックして！！」
4. iframe「おっしゃクリックしたで！」
5. コントローラー「でゅえーい」

- 自分のフレーム:同一オリジンの子孫フレームも含めて、スパイが直接探す(検証の結果、chromeもuserscriptsもabout:blankの中身を取得できたので)
- クロスオリジンの子フレーム:そのフレームのスパイに任せて、報告をリレーする

### 入れ子iframeはバケツリレー

- どの iframe 要素から届いたかは event.source === iframe.contentWindow で特定する
- 足すのは getBoundingClientRect() に、border(clientLeft / clientTop)と padding を加えた値
- iframe に CSS の transform や zoom がかかっていると単純な足し算ではずれるけど、まあまずは無視！！あとからなんとかしよう。

### postMessage偽造対策

- 命令系(起動・破棄・クリック)は chrome.runtime 経由で background から frameId を指定して送り、postMessage は座標の報告リレーにだけ使う

### 要素が動いたり消えたりする場合の対策

- スパイ側で id → WeakRef<Element> のマップを持っておき、クリックの直前に「まだ DOM にあるか」「まだ見えているか」を確認してから押し、結果(成功 / 消えてた)を返すようにする

## listnerのみのボタンを検出する adviced by claude

```ts
// hook.ts(MAIN world, document_start)
const TYPES = new Set([
  "click",
  "pointerdown",
  "pointerup",
  "mousedown",
  "mouseup",
  "touchstart",
  "touchend",
]);
const orig = EventTarget.prototype.addEventListener; // ① 本物を退避

EventTarget.prototype.addEventListener = function (type, listener, options) {
  // ② ここで「誰が・何のイベントを」登録したか記録できる
  if (TYPES.has(type) && this instanceof Element) {
    this.setAttribute("data-cs-listener", "");
  }
  return orig.call(this, type, listener, options); // ③ 本物を呼んで、普段どおり登録させる
};
```

- DOMは両方のworldで共有されているので、属性でマークしておけば content.js 側から querySelectorAll("[data-cs-listener]") で拾えます。属性がページに残るのが気になるなら、WeakSet に記録しておき、CustomEvent で問い合わせる方式でも実現できます。
- onclick = ... のプロパティ代入は addEventListener を通らないので、HTMLElement.prototype の onclick setter もフックが必要です。インライン属性の onclick は hasAttribute で判定できます。
- このフック方式の限界
  - イベント委譲: React など、document やルート要素にlistenerを1つだけ付けるタイプの実装は、どの要素がボタンなのか分かりません。そのため、cursor: pointer、小さな正方形のサイズ、四隅への配置、× や SVG の中身といった既存のヒューリスティクスとスコアを組み合わせる形になります。listenerの有無は加点要素の一つとして扱うのが現実的です。
  - フック検知: 一部のスクリプトは Function.prototype.toString でネイティブ関数かどうかを見て、改ざんを検知します。広告ではまれですが、念のため頭の片隅に置いておくとよいです。
  - パフォーマンス: 全ページ・全フレームで常に動くので、フック内の処理はできるだけ軽く保つ必要があります(型のチェックと属性付けだけにする)。

## isolated worldについて

- 拡張機能やユーザースクリプトのコードは、ページのJavaScriptとは別の世界で実行される。家(Dom)は共有してるけど部屋(World)は違うぜ、な感じ。
- content world(拡張)とpage world(ページ)のJSの変数や関数は別物なので原則としてお互いに干渉できない。ページ側が拡張機能の権限とかデータを乗っ取らないようセキュリティ対策として分離されている。
- Chromeではcontent worldをISOLATED_WORLD、page worldをMAIN_WORLDと呼ぶことが ある。ユーザースクリプトもcontent worldで動く。
- [参考 by グーグル](https://developer.chrome.com/docs/extensions/develop/concepts/content-scripts?hl=ja)

```

※DOMは両方のworldで共有される
┌───────────── 1つのタブ ───────────────┐
│ DOM(HTML要素) │
│ │
│ page world │ content world │
│ ・ページのJS │ ・拡張/userscript │
│ ・広告のJS │ ・独自のwindow変数 │
│ ・独自の │ ・独自の │
│ EventTarget │ EventTarget │
│ .prototype │ .prototype │
└──────────────────────────────────────┘

```

- それぞれのwindowオブジェクト別物でありつつも、同じDOMを参照している。
  - それぞれのwindowオブジェクト経由でpageとcontentの2箇所からDOMをつつきあってるイメージ。
- DOMは共有されているので、片方で属性を付けるともう片方からも見える。
  - `document.getElementById()`はどっちから読んでも同じDOM要素を指しているものの、DOMを包むJSのラッパーオブジェクト自体は別物。だから、実体に直接書き込まれる属性付与は両方から見えるけど、JSのプロパティに書き込むと片方からしか見えない。

```js
// page world(hook)
el.setAttribute("data-cs-listener", ""); // 実体に書かれる → content からも見える ✅
el.__csListener = true; // pageのラッパーにつくだけ。 → content からはundefinedになる ❌
```

| 共有されるもの                               | 共有されないもの                                                            |
| -------------------------------------------- | --------------------------------------------------------------------------- |
| DOMツリー(要素、属性、テキスト)              | windowのグローバル変数                                                      |
| CSSとレイアウト                              | 関数・クラス・インスタンス                                                  |
| DOMイベント(click, message, CustomEventとか) | プロトタイプ(EventTarget.prototypeとか(hookをpageに送り込むのはこれが理由)) |

そんで、UIはどっちからも手が届く場所に置かれているから、

- ページの CSS が UI に効いてしまう
- ページのスクリプトが UI を消したり、覗いたりできる
  ってことが起こる。なのでclosed Shadow DOM で包むことで対処する。ほぼほぼこれで問題ないと思われる。

#### shadowDom open と closed の違い

| open                                         | closed                                            |
| :------------------------------------------- | :------------------------------------------------ |
| host.shadowRoot 誰でも中を取得できる         | null。作った側が参照を持っているときだけ触れる    |
| event.composedPath() 中の要素まで見える      | ホストより内側は隠れる                            |
| デバッグ DevTools やコンソールから触りやすい | DevTools では見えるが、コンソールからは触りにくい |

##### ビルドで切り替える感じで

```ts
const root = host.attachShadow({ mode: __DEV__ ? "open" : "closed" });
```

本番では closed、開発中は open にしておくと、デバッグのしやすさと隔離の強さを両立できる。esbuild なら `define: { __DEV__: "true" }` のようにビルド時に切り替えられる。

### page 注入 = ページ側の世界に入り込むこと

- chrome拡張では「MAIN world で実行」と呼ぶらしい
- やり方は簡単で、共有されてるDOMに`<script>`タグを打ち込む。するとブラウザがページのスクリプトとして実行してくれる
- chromeでのやり方はもっと簡単で、`"world": "MAIN"` を指定するだけ。
- userscriptsでは、`@inject-into`で指定する。以下の表を参考。

| 指定    | 動く場所                              |
| :------ | :------------------------------------ |
| content | content world                         |
| page    | page world                            |
| auto    | まずはpageを試して無理そうならcontent |

- page注入の代償
  - ページから見えるので、ページ側から覗かれたり破壊される可能性がある。
  - CPSでブロックされることがある。
  - GM APIが使えない

> [!tip]
> GoogleChromeでは、`"world": "MAIN"` を指定すると、`<script>` を差し込むのではなく、ブラウザが直接ページ側の world でコードを実行する。そのため、**CSP が厳しいサイトでもブロックされない** のだ。iOS にはない強み

### iframeとの関係

「どのiframeに入れるか」と「どのworldで動くか」は全く別の話。
フレームごとに、page/contentの2つのworldが存在する。どっちに入れるかは拡張機能とかユーザースクリプトの設定で決まる。

```

タブ
├─ トップ(news.example)
│ ├─ page world
│ └─ content world
├─ iframe(doubleclick.net)
│ ├─ page world
│ └─ content world
└─ iframe(youtube.com)
├─ page world
└─ content world

```

## document_start ?

UserScriptsでは、`@run-at document-start`を指定すると、DOMが構築される前にスクリプトが実行される。これにより、ページのJSがDOMを操作する前にフックを仕掛けることが可能になる。
Chrome拡張では、`"run_at": "document_start"`を指定することで同様の効果が得られる。Chrome拡張の方が確実に実行される。

## about:blankのiframe

外部との通信はせずに、親とかから中身を注入するだけのiframeのこと。親と同じオリジンになるよ。器だけ先に投げておいてあとから注入するイメージ。

```html
<iframe src="about:blank" ...> </iframe>
```

about:blankを引っこ抜くスクリプト▼

```js
/*
src属性が「未指定」「空文字（src=""）」「src="about:blank"」のどれであっても、ブラウザ内部の location.href はすべて "about:blank" に統一される
*/
const blankIframes = Array.from(document.querySelectorAll("iframe")).filter(
  (iframe) => {
    try {
      // 1. 同一オリジン（アクセス可能）かチェックし、実際のURLが about:blank か確認
      // ※srcdoc も含めるなら === 'about:srcdoc' も追加
      return iframe.contentWindow?.location.href === "about:blank";
    } catch (e) {
      // クロスオリジン、または sandbox 制限がある場合は SecurityError になるため除外
      return false;
    }
  },
);
```
