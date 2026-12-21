# CloseSniper

ポップアップ広告の閉じるボタンを秒で見つけて撃ち抜きます。

## コンセプト

- スマホで「×が小さくて押せない」「×を押したつもりが広告を開いた」を減らす
- 広告ブロッカーではない。広告の表示はそのままに、閉じる操作だけを楽にする
- ×の位置がどこでも、ユーザーは毎回同じ場所（画面下部）を押すだけで閉じられる

## ざっくり仕様

- 起動すると画面にフローティングボタンが表示される
  - 移動可
  - フローティングボタンの非表示に関しては今後検討
- フローティングボタンを押すと、広告の閉じるボタンを探しに行く
  - 広告の閉じるボタンを見つけると光らせて、画面下部にクリックボタンを表示する
  - 複数見つかった場合は、ボタンで選択できるようにする
- クリックボタンを押すと、プログラム側で閉じるボタンをクリックする
  - クリック後は、フローティングボタンに戻る

## 必要な機能など

- 閉じるボタンを探すロジック -> core
- プログラム経由で閉じるボタンをクリックするロジック -> core
- フローティングボタンのUI -> ui

## 画面の状態

```
[待機] --フローティングボタン--> [検索] --候補あり--> [選択] --クリックボタン--> [待機]
                                    |                    |
                                    +--候補なし--> [見つかりませんでした] --キャンセル---------> [待機]
```

### 待機

- 画面にフローティングボタンを標示
- ドラッグで移動可能/位置は保存して次回も同じ場所に
- 動画の自動再生など全画面表示中はフローティングボタンを非表示にする
  - `document.fullscreenElement`はもちろんのこと、`position: fixed; inset: 0; width: 100vw; height: 100vh;`の疑似フルスクリーンも検討
- 手動非表示機能は今後検討

### 検索

- フローティングボタンを押すと、広告の閉じるボタンを探しに行く
- 探す範囲は、ページ本体と、できればiframeの中

### 選択

- 見つかった候補を光らせる
  - クリック対象はより強く光らせる・アニメーションする等工夫する
- 画面下部に「クリック」「前へ」「次へ」「キャンセル」ボタンを表示する
- 「クリック」で候補をクリックする
- 「前へ」「次へ」で候補を切り替えられる
  - 候補が1つならdisabled
- キャンセルで候補を非表示にして、フローティングボタンに戻る
- 確信度が低い候補しかないのならば、「枠ごと消す」を代わりに出す。

### クリック後

- プログラム側で選択中の閉じるボタンをクリックする
- 少し待ってから対象が消えたかどうか確認する
  - 消えた: チェックマークを出して待機に戻る
  - 消えていない: 「閉じるボタンが押せませんでした」と表示して、「枠ごと消す」を提案する

#### 消えたか判定

- 対象要素がDOMから消えた（!el.isConnected）
- 非表示になった（display === 'none' または opacity === '0'）
- 画面上のサイズが 0 になった、または親の固定オーバーレイが消えた

### 候補なし

- 「閉じるボタンが見つかりませんでした」と表示
- 別オリジンのiframeがあれば、「枠ごと消す」を提案する

## 閉じるボタン判定ロジック

```javascript
const CLOSE_TEXT = /^(×|✕|✖|╳|x|close|閉じる|とじる)$/i;
const CLOSE_LABEL = /(close|dismiss|閉じる|とじる|消す|skip|スキップ)/i;
const CLOSE_IDCLS = /(close|dismiss|btn-x|icon-x|btn-close|icon-close)/i;
```

| 点数 | 条件                                                                       | 補足                                     |
| ---- | -------------------------------------------------------------------------- | ---------------------------------------- |
| 50   | `CLOSE_LABEL` が `aria-label` / `title` に完全一致                         | スクリーンリーダー向けの属性は信頼度高め |
| 40   | `CLOSE_LABEL` が `aria-label` / `title` に完全一致はしないが、部分一致     | スクリーンリーダー向けの属性は信頼度高め |
| 40   | `CLOSE_TEXT` が `textContent.trim()` に完全一致                            | テキスト内のxなどの誤爆防止で完全一致    |
| 30   | `CLOSE_IDCLS` が `id` / `className` に完全一致または部分一致               |                                          |
| 25   | 祖先に position: fixed または sticky かつ高 z-index（例: 100以上）がある   |                                          |
| 20   | クリック可能な要素（button, [role="button"], a, cursor: pointer）          |                                          |
| 15   | 祖先の枠の右上・左上など「隅」に配置されている                             | 閉じるボタンの典型位置（相対座標で判定） |
| 10   | 要素のサイズが小さい（例: 幅・高さが 12px〜64px 程度）                     | 大きすぎるリンクバナーを弾く             |
| -50  | 非表示（display: none / visibility: hidden / opacity: 0 / サイズ0）        | 見えないボタンは候補から除外             |
| -40  | 広告URLっぽい `<a href="...">` を持っている（外部ドメインへの遷移）        | 偽装「×」ボタン（ダークパターン）の除外  |
| -20  | `CLOSE_TEXT` に一致するが、近くに `<input type="search">` やフォームがある |                                          |
| -20  | クリック不可                                                               |                                          |

## クリック動作

マウスの動作を模倣する。あとsvgはそもそもクリックできないから、マウスで。

```js
function smartClick(el) {
  const opts = { bubbles: true, cancelable: true, view: window };
  el.dispatchEvent(new PointerEvent("pointerdown", opts));
  el.dispatchEvent(new MouseEvent("mousedown", opts));
  el.dispatchEvent(new PointerEvent("pointerup", opts));
  el.dispatchEvent(new MouseEvent("mouseup", opts));
  el.click();
}
```

### gemini氏の助言

> SVG要素自体に click や pointerdown が発火すること自体はありますが、アイコン描画に使われる <svg> や <path> はクリックイベントのリスナーが親の <button> や <a> / <div> に付いているケースが多いです。smartClick(el) でSVG自体を叩いても反応しない場合、クリック可能な祖先要素（el.closest('button, a, [role="button"]') や cursor: pointer の親）へイベントを委譲するフォールバックがあると成功率が上がります。

## Iframe連携

chrome拡張は可能。iOSのuserscriptsは要検証。ブックマークレットは無理。
chromeはjsonで

```json
"content_scripts": [{
  "matches": ["<all_urls>"],
  "js": ["findx.js"],
  "all_frames": true,
  "match_origin_as_fallback": true
}]
```

- matches: <all_urls>：どのサイトのページでも動かす。ads.example も対象に入る
- all_frames: true：トップのページだけでなく、iframeの中にも入れる
- match_origin_as_fallback: true：広告には、URLのない空のiframe（about:blank）の中に中身を書き込む形のものも多いので、それにも入れるための設定（Chromeの場合）

参考までに、usescriptsはヘッダーで @match _://_/\* を指定し、@noframes を付けなければ、iframeの中でも実行され得る。

- トップのページとiframeはpostMessageで連携する
- メッセージの型はtypes.tsとかで定義する。受信側はtypeを必ずチェックすること
- 流れ：
  - トップ → 各iframe：findx:search（候補を探して）
  - iframe → トップ：findx:candidates（候補の位置とスコア）
  - トップは、iframeの位置と合わせて画面上の座標に変換し、光らせる
  - トップ → 該当iframe：findx:click（n番目の候補を押して）

### claude氏の助言

> PCのChromeで拡張を読み込み、DevToolsのコンソール上部にあるドロップダウン（top と書かれたもの）で広告iframeを選ぶと、そのiframeの中でFindXが動いているかを確認できます。最初はここでiframe役のログが出るかを見るのがおすすめです。

## 枠ごと消す

対象のiframe、またはそれを含む固定表示の要素を display: none にする

### 消し方

- fixed系の広告なら`display: hidden;`
- 記事中の広告は `visibility: hidden;` でレイアウト崩れを防止する

### フォールバック的な

ただ、広告じゃないiframeも沢山あるので、

- 決済・認証系のドメインは判定から外す
- ユーザーが押す前に何が消えるかを光らせて見せる
- 元に戻せるようにする
  は死守する

### claude氏の助言

> 消した結果、サイトが「広告ブロッカーを使っていますね」というメッセージを出すことがあります。これは避けにくいので、READMEなどで注意書きしておくと親切です

## そのほか

- 見た目の独立：UIはShadow DOMで包み、サイトのCSSの影響を受けない／与えない
- 最前面：z-index は最大値（2147483647）にする
- プライバシー：外部への通信はしない。ページの内容を送信・保存しない
- 互換性：ES2020（iOS 15のSafari）で動く
- 除外：銀行など、動かしたくないサイトは除外できるようにする

## 構成

```
findx/
├─ src/
│  ├─ core/            検出・スコア・クリック・iframe連携・枠ごと消す
│  ├─ ui/              フローティングボタン・ハイライト・クリックバー・トースト
│  ├─ platform/        設定の保存（localStorage / chrome.storage を差し替え）
│  ├─ types.ts         候補・メッセージの型
│  ├─ userscript.ts    エントリ（ユーザースクリプト）
│  ├─ bookmarklet.ts   エントリ（ブックマークレット）
│  └─ extension.ts     エントリ（ブラウザ拡張）
├─ extension/manifest.json
├─ build.mjs           esbuildで dist/ に各形態を出力
└─ tsconfig.json
```

|担当| 中身|
|core| 閉じるボタンを探す／プログラム経由でクリックする／iframe連携／枠ごと消す|
|ui |フローティングボタン／候補のハイライト／クリックバー／トースト|
|platform| 設定（ボタン位置・除外サイト）の保存|

## 今後検討

今後検討すること
フローティングボタンの非表示方法（長押し、サイトごとにオフ、など）
Userscriptsアプリでiframe内でもスクリプトが動くかの検証
後から表示される広告への対応（MutationObserverで自動検索するか）
Shadow DOM内の×の検出
誤検出を集めて、スコアを調整するためのテスト用ページ

## 参考

- [postMessage](https://developer.mozilla.org/ja/docs/Web/API/Window/postMessage)
- [postMessage example](https://qiita.com/P-man_Brown/items/cf14a088798e050abaa9)
- [shadowDom](https://developer.mozilla.org/ja/docs/Web/API/Window/postMessage)
- [shadowDom example](https://qiita.com/tanimoto-hikari/items/8f56ee7d2166fe561fc6)
