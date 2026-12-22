# 画像だけで構成されるボタン

## [ギガファイル便](https://gigafile.nu/)で出現したやつ

### 閉じるボタンの構造

computedを参照したra、`background-image: url(data:image/svg+xml;charset=utf-8,%3Csvg width='24' height='24' viewBox='338 4 16 18' fill='black' fill-opacity='0.6' xmlns='http://www.w3.org/2000/svg'%3E%3Cpath d='M354 9.31L352.69 8l-5.19 5.19L342.31 8 341 9.31l5.19 5.19-5.19 5.19 1.31 1.31 5.19-5.19 5.19 5.19 1.31-1.31-5.19-5.19z' fill-rule='evenodd'/%3E%3C/svg%3E);`が付与されていた
iframeの外にあって、トップからアクセスも可能(liteでも拾えるはず)だが、中身は空で、判定漏れ。

```html
<button id="ats-slider-button-16" class="ats-slider-button rendered"></button>
```

全体像▼

```html
<div id="ats-slider-wrapper-16" class="ats-slider-wrapper">
  <div id="ats-slider-div-16" class="ats-slider rendered">
    <button
      id="ats-slider-button-16"
      class="ats-slider-button rendered"
    ></button>
    <!-- 👆️こいつや！！ -->
    <div class="ats-slider-wrapper-paper">
      <div class="ats-slider-wrapper">
        <div
          id="ats-slider-11"
          style="height: auto !important; max-height: none !important; padding-left: 0px !important; margin-left: 0px !important;"
          data-google-query-id="CKHpxaXo5ZgDFXZeDwIdafUDYw"
        >
          <div
            id="google_ads_iframe_/83555300,21954917504/nu-face/gigafile/jp_gigafile_sp_wipe_0__container__"
            style="border: 0pt; max-height: none !important; max-width: 409px !important; padding: 0px !important; width: 409px !important; height: auto !important;"
          >
            <iframe
              id="google_ads_iframe_/83555300,21954917504/nu-face/gigafile/jp_gigafile_sp_wipe_0"
              name="google_ads_iframe_/83555300,21954917504/nu-face/gigafile/jp_gigafile_sp_wipe_0"
              title="サードパーティの広告コンテンツ"
              width="409"
              height="341"
              scrolling="no"
              marginwidth="0"
              marginheight="0"
              frameborder="0"
              aria-label="広告"
              tabindex="0"
              allow="private-state-token-redemption"
              style="border: 0px; vertical-align: bottom;"
              data-google-container-id="a"
              data-gtm-yt-inspected-13="true"
              data-integralas-id-421cf3a8-7ad0-2694-16fb-df88e6bd8ee5=""
              data-load-complete="true"
            ></iframe>
          </div>
        </div>
      </div>
    </div>
  </div>
</div>
```

### adviced by google

ご提示いただいた CloseSniper v0.1.0 のスコアリングエンジン（配列 N と isKeyRule によるゲート処理）を拝見しました。現在の設計は非常にクリーンで堅牢です。
今回の ats-slider-button-16 が弾かれてしまう原因は、isKeyRule: true（必須条件）を1つも満たせないためです。
• テキスト、ラベル、擬似要素の content がすべて空。
• クラス名・ID（ats-slider-button）に close や btn-x などの単語が含まれていない。
• 背景画像の data:image/svg+xml 内にファイル名（close など）が含まれていない。
現在のアーキテクチャ（isKeyRule と減点ルールの組み合わせ）を壊さずに、この種の「無言のSVG背景アイコン＋広告隣接ボタン」を安全に拾い上げるための強化案を提案します。

1. 新しい isKeyRule の追加：構造と文脈による「閉じボタン」判定

テキストやクラス名に頼らず、「広告コンテナの角に配置された、背景画像付きの小さな空ボタン」という構造そのものを isKeyRule: true として追加します。
以下の条件をすべて満たす要素に score: 45, isKeyRule: true を与えるルールを追加します。

1. 空のクリック可能要素：e.clickable が true で、e.text === "" かつ子要素にテキストがない。
2. アイコンサイズの正方形：幅・高さが 12px 〜 48px の範囲内で、アスペクト比が正方形に近い（例：0.7 <= width / height <= 1.4）。
3. 視覚的なアイコン実体がある：e.cs.backgroundImage が "none" ではない（data:image/svg+xml や url(...) が指定されている）、または内部に小さな <svg> / <img> を1つだけ持つ。
4. 広告コンテナの境界・角に配置されている：親を2〜3階層さかのぼった要素の中に iframe や広告関連属性（[id*="google_ads"], [data-google-query-id], [class*="ad-"], [class*="ads"], [class*="slider"], [class*="wipe"], [class*="overlay"]）が存在し、かつそのコンテナの角（右上・左上など）付近に位置している。
   これだけで、今回の ats-slider-button-16 は 45（新KeyRule）＋ 30（fixed/sticky祖先）＋ 20（クリック可能）＋ 15（枠の隅）＝ 110点 となり、閾値（65）を余裕でクリアします。

5. SVGデータURIの軽量チェック（補助の isKeyRule）

今回のケースではSVG内に文字がありませんでしたが、他サイトの data:image/svg+xml には id="close" や単純なバツ印の構造が含まれることが多いです。既存の oe（背景画像URLチェック）を拡張し、以下のように data:image/svg+xml のデコード文字列も軽く検査するとさらに網羅率が上がります。
• キーワード検査：decodeURIComponent したSVG文字列に close, cross, times, dismiss, cancel が含まれていれば isKeyRule: true（40点）。
• 単一シンプル図形検査：SVG内の <path> または <line> の総数が 1〜2個だけ であり、かつボタンが「空ボタン＋広告枠の隅」の条件を満たす場合に加点する（複雑な企業ロゴやメニューアイコンとの誤爆を防ぎます）。

3. 誤爆を防ぐためのガード（減点ルールの追加）

テキストやクラス名に依存しないルールを入れると、画面隅にある「ハンバーガーメニュー」「検索アイコン」「SNSシェアボタン」を誤爆するリスクが出ます。既存の減点ルールに加えて、以下のマイナススコアを入れておくと精度が安定します。
• ナビゲーション・ヘッダー内（-50）：e.elem.closest("nav, header") の内側にある場合は大きく減点する（広告のオーバーレイは通常 body 直下や独立した div に挿入されるため）。
• 他機能のキーワード（-60）：labels、classList、id に menu, search, share, play, mute, volume, info, policy, adchoices（広告の「i」マークやAdChoicesリンク）が含まれる場合は除外・減点する。

追加用コードのイメージ（既存配列 N への組み込み）

現在のミニファイ前のソースコードに組み込む場合、以下のような判定ヘルパーを N に追加する形になります。
javascript
// 広告コンテナの隅にある背景アイコンボタン判定（isKeyRule: true）
const AD_CONTAINER_SELECTOR = 'iframe, [id*="google_ads"], [data-google-query-id], [class*="overlay"], [class*="wipe"], [class*="popup"], [class*="modal"], [class*="banner"]';
const NON_CLOSE_WORD = /(menu|search|share|play|pause|mute|volume|sound|info|adchoices|privacy|expand|open)/i;

function isAdCornerIconButton(e) {
// 1. クリック可能でテキストが空、かつ除外ワードを含まない
if (!e.clickable || e.text !== "") return false;
const meta = `${e.id} ${e.classList.join(" ")} ${e.labels.join(" ")}`;
if (NON_CLOSE_WORD.test(meta)) return false;

// 2. アイコンとして妥当なサイズ・比率か（12px〜48pxのほぼ正方形）
const { width, height } = e.rect;
if (width < 12 || width > 48 || height < 12 || height > 48) return false;
const ratio = width / height;
if (ratio < 0.7 || ratio > 1.4) return false;

// 3. 背景画像（SVGデータURI含む）または単一の小さなSVG/IMGを持つか
const hasBgImage = e.cs.backgroundImage && e.cs.backgroundImage !== "none";
const hasSingleIconChild = !hasBgImage && e.elem.children.length === 1 && e.elem.firstElementChild.matches("svg, img");
if (!hasBgImage && !hasSingleIconChild) return false;

// 4. 近い祖先（3階層以内）に広告・オーバーレイ要素が含まれるか
let parent = e.elem.parentElement;
for (let i = 0; i < 3 && parent && parent !== e.elem.ownerDocument.body; i++, parent = parent.parentElement) {
if (parent.matches(AD_CONTAINER_SELECTOR) || parent.querySelector(AD_CONTAINER_SELECTOR)) {
return true;
}
}
return false;
}
コードは注意してご使用ください。
これをルール配列 N に { score: 45, reason: "広告枠内の空アイコンボタン", isKeyRule: true, condition: isAdCornerIconButton } として追加し、同時に e.elem.closest("nav, header") への減点ルール（-50）を1つ足しておけば、既存のロジックと綺麗に噛み合います。
このロジックを実際のコードに反映するにあたり、もしよろしければ以下の点を教えていただけますか？
• 誤爆の許容度：現在の閾値（65点）を保ったまま、今回のような広告を優先して拾いたいか、あるいは誤検出を極力ゼロに近づけたいか
• 他にも拾えなかった広告のパターン（例：<div> タグだけで作られているボタン、または文字や画像が一切ない透明ボタンなど）があれば共有していただければ、まとめて条件を最適化できます
