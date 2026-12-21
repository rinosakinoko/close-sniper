どちらも、今の段階でかなり改善できます。

## 1. iframe内の×

**同一オリジンのiframeなら、今すぐ届きます**

今回のprofitxやprebidのように、`src` がなく中身をスクリプトで書き込むiframe（`about:blank` や `srcdoc`）は、**同一オリジン**です。なので、トップのページから `contentDocument` で中を覗けます。拡張がなくても、ブックマークレットで届きます。

```ts
for (const frame of document.querySelectorAll("iframe")) {
  const doc = frame.contentDocument; // 別オリジンなら null
  if (!doc) continue;
  const offset = frame.getBoundingClientRect();
  const inner = findCloseCandidates(doc);
  // 照準の位置は offset.left / offset.top を足して画面座標に直す
}
```

ただ、別のドキュメントの要素を扱うので、注意点が3つあります。

- **`instanceof` が効かない**：iframeの中の要素は、iframe側の `HTMLElement` や `SVGElement` から作られています。なので、トップの `elem instanceof SVGElement` は `false` になります。preFilterのSVG除外や、`isClickable` の `instanceof HTMLElement` が誤動作するので、`elem.namespaceURI === "http://www.w3.org/2000/svg"` や `tagName` で判定する形に変えておくと安全です
- **画面サイズはiframeのものを使う**：`isOnScreen` の `window.innerHeight` は、`elem.ownerDocument.defaultView.innerHeight` にします
- **`getComputedStyle` も同じ**：`elem.ownerDocument.defaultView!.getComputedStyle(elem)` にしておくのが確実です

この3つを直しておくと、あとで拡張に進んだときも、同じコードがそのままiframeの中で動きます。

**別オリジンのiframeは、拡張に進むしかない**

doubleclickなどの別オリジンの中身は、前に話したとおり、拡張の `all_frames` と `postMessage` の中継が必要です。ただ、ここまでの事例を見ると、Googleのサイドレールやprofitxのインタースティシャルのように、**閉じるボタン自体はiframeの外にある広告もかなり多い**です。なので、「同一オリジンのiframeへの対応」→「拡張で別オリジンへの対応」の順に進めるのが良いと思います。

## 2. 覆われて隠れている要素

`document.elementFromPoint(x, y)` を使うと、「その座標で**一番上に表示されている要素**」が分かります。×の中心座標で呼んで、返ってきた要素が×自身か×の子孫でなければ、何かに覆われている、と判断できます。

```ts
function isTopmost(elem: Element): boolean {
  const doc = elem.ownerDocument;
  const r = elem.getBoundingClientRect();
  // 中心と、少し内側の4点を調べる（一部だけ覆われている場合への対策）
  const points: [number, number][] = [
    [r.left + r.width / 2, r.top + r.height / 2],
    [r.left + 2, r.top + 2],
    [r.right - 2, r.top + 2],
    [r.left + 2, r.bottom - 2],
    [r.right - 2, r.bottom - 2],
  ];
  return points.some(([x, y]) => {
    const hit = doc.elementFromPoint(x, y);
    return !!hit && (hit === elem || elem.contains(hit));
  });
}
```

**どこに入れるか**

`elementFromPoint` は軽い処理ではないので、preFilterで全要素に使うと重くなります。スコアを付けて**候補が数個に絞られたあと**、`findCloseCandidates` の最後で使うのが良いと思います。

```ts
return deduped.filter((c) => isTopmost(c.elem));
```

**注意点**

- **FindX自身のUIは気にしなくて大丈夫**：`elementFromPoint` は `pointer-events: none` の要素を無視するので、ホストや照準はすり抜けます。ただし、フローティングボタンやクリックバーなど `pointer-events: auto` の要素は当たってしまいます。検索の前に、ボタンやバーの裏に×が隠れていないか、気にしておくと良いです
- **×自身が `pointer-events: none` の場合**：×の見た目だけの要素で、実際のクリックは下の要素が受けている、という作りもたまにあります。その場合は「親が返ってきたらOK」と緩めることも検討してください
- **iframeの中の要素**：iframeのドキュメントの `elementFromPoint` に、iframe内の座標で渡します。上のコードは `elem.ownerDocument` を使っているので、そのまま動きます

これを入れると、「覆われて押せない×」が候補から消えるので、表示もすっきりしますし、照準を合わせたのに押せない、という誤クリックも防げます。
