# chrome メモ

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
const orig = EventTarget.prototype.addEventListener;

EventTarget.prototype.addEventListener = function (type, listener, options) {
  if (TYPES.has(type) && this instanceof Element) {
    this.setAttribute("data-cs-listener", "");
  }
  return orig.call(this, type, listener, options);
};
```

- DOMは両方のworldで共有されているので、属性でマークしておけば content.js 側から querySelectorAll("[data-cs-listener]") で拾えます。属性がページに残るのが気になるなら、WeakSet に記録しておき、CustomEvent で問い合わせる方式でも実現できます。
- onclick = ... のプロパティ代入は addEventListener を通らないので、HTMLElement.prototype の onclick setter もフックが必要です。インライン属性の onclick は hasAttribute で判定できます。
- このフック方式の限界
  - イベント委譲: React など、document やルート要素にlistenerを1つだけ付けるタイプの実装は、どの要素がボタンなのか分かりません。そのため、cursor: pointer、小さな正方形のサイズ、四隅への配置、× や SVG の中身といった既存のヒューリスティクスとスコアを組み合わせる形になります。listenerの有無は加点要素の一つとして扱うのが現実的です。
  - フック検知: 一部のスクリプトは Function.prototype.toString でネイティブ関数かどうかを見て、改ざんを検知します。広告ではまれですが、念のため頭の片隅に置いておくとよいです。
  - パフォーマンス: 全ページ・全フレームで常に動くので、フック内の処理はできるだけ軽く保つ必要があります(型のチェックと属性付けだけにする)。
