## [Yahoo ニュース](https://news.yahoo.co.jp/) サイド

- iframe内で確認
- 判定失敗: iframeってのが原因ですね。まあまだ対応していないのでしゃーなし！
- `data-i-elm="close"`がヒント

```html
<i
  style="display: flex; position: initial; background: rgba(255, 255, 255, 0.8); border-width: medium; border-style: none; border-color: currentcolor; border-image: none; float: none; width: auto; height: 15px; margin: 0px; opacity: 1; padding: 1px 2px 1px 0px; line-height: inherit; font-size: inherit; font-weight: normal; color: inherit; inset: auto; visibility: inherit; text-size-adjust: none; border-radius: 0px; order: 1; box-sizing: border-box;"
  data-i-elm="close"
  ><svg
    xmlns="http://www.w3.org/2000/svg"
    width="13"
    height="13"
    viewBox="0 0 13 13"
    data-i-elm="close-svg"
    style="opacity: 1;"
  >
    <g fill-rule="evenodd" fill="#555">
      <path
        d="M2.6953 1.90371C2.4763 1.68471 2.1223 1.68471 1.9033 1.90371C1.6853 2.12271 1.6853 2.47671 1.9033 2.69471L5.7085 6.49991L1.9033 10.3051C1.6853 10.5241 1.6853 10.8771 1.9033 11.0961C2.1223 11.3151 2.4763 11.3151 2.6953 11.0961L6.5 7.29141L10.3043 11.0957C10.5233 11.3147 10.8783 11.3147 11.0963 11.0957C11.3143 10.8777 11.3143 10.5237 11.0963 10.3047L7.2915 6.49991L11.0963 2.69511C11.3143 2.47711 11.3143 2.12211 11.0963 1.90411C10.8783 1.68511 10.5233 1.68511 10.3043 1.90411L6.5 5.70841L2.6953 1.90371Z"
      ></path>
    </g></svg
></i>
```

## [Yahoo ニュース](https://news.yahoo.co.jp/) サイド2

```json
{
  "score": 100,
  "tag": "I",
  "text": "",
  "reasons": "data-*属性にclose系(35) / 祖先にposition:fixed/sticky(30) / クリック可能な要素(20) / 枠の隅に配置されている(15)"
}
```

```html
<i
  style="display: flex; position: initial; background: rgba(255, 255, 255, 0.8); border-width: medium; border-style: none; border-color: currentcolor; border-image: none; float: none; width: auto; height: 15px; margin: 0px; opacity: 1; padding: 1px 2px 1px 0px; line-height: inherit; font-size: inherit; font-weight: normal; color: inherit; inset: auto; visibility: inherit; text-size-adjust: none; border-radius: 0px; order: 1; box-sizing: border-box;"
  data-i-elm="close"
  ><svg
    xmlns="http://www.w3.org/2000/svg"
    width="13"
    height="13"
    viewBox="0 0 13 13"
    data-i-elm="close-svg"
    style="opacity: 1;"
  >
    <g fill-rule="evenodd" fill="#555">
      <path
        d="M2.6953 1.90371C2.4763 1.68471 2.1223 1.68471 1.9033 1.90371C1.6853 2.12271 1.6853 2.47671 1.9033 2.69471L5.7085 6.49991L1.9033 10.3051C1.6853 10.5241 1.6853 10.8771 1.9033 11.0961C2.1223 11.3151 2.4763 11.3151 2.6953 11.0961L6.5 7.29141L10.3043 11.0957C10.5233 11.3147 10.8783 11.3147 11.0963 11.0957C11.3143 10.8777 11.3143 10.5237 11.0963 10.3047L7.2915 6.49991L11.0963 2.69511C11.3143 2.47711 11.3143 2.12211 11.0963 1.90411C10.8783 1.68511 10.5233 1.68511 10.3043 1.90411L6.5 5.70841L2.6953 1.90371Z"
      ></path>
    </g></svg
></i>
```

## [Yahoo ニュース](https://news.yahoo.co.jp/) ポップアップ

```json
{
  "score": 110,
  "tag": "DIV",
  "text": "",
  "reasons": "CLOSE_IDCLS完全一致または部分一致(45) / 祖先にposition:fixed/sticky(30) / クリック可能な要素(20) / 枠の隅に配置されている(15)"
}
```

```html
<div
  class="_headerCloseButton_48jix_48"
  style="border: 4px solid rgb(255, 217, 0); outline: 3px solid black; border-radius: 4px;"
>
  <svg
    width="28"
    height="29"
    viewBox="0 0 28 29"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
  >
    <path
      fillRule="evenodd"
      clipRule="evenodd"
      d="M5.59171 20.8374C5.1361 21.293 5.1361 22.0317 5.59171 22.4873C6.04732 22.9429 6.78601 22.9429 7.24162 22.4873L14 15.729L20.7584 22.4873C21.214 22.9429 21.9527 22.9429 22.4083 22.4873C22.8639 22.0317 22.8639 21.293 22.4083 20.8374L15.6499 14.079L22.4083 7.32067C22.8639 6.86505 22.8639 6.12636 22.4083 5.67075C21.9527 5.21514 21.214 5.21514 20.7584 5.67075L14 12.4291L7.24162 5.67075C6.78601 5.21514 6.04732 5.21514 5.59171 5.67075C5.1361 6.12636 5.1361 6.86505 5.59171 7.32067L12.3501 14.079L5.59171 20.8374Z"
      fill="currentColor"
    ></path>
  </svg>
</div>
```

## [ギガファイル便 ](https://gigafile.nu/)

### モーダルポップアップ

- 判定成功: "CLOSE_IDCLS完全一致または部分一致(30) / 祖先にposition:fixed/sticky(25) / クリック可能な要素(20)"

```html
<button
  class="smarttag-adx-inst__close-btn"
  type="button"
  style="outline: 3px solid red;"
></button>
```

### 画面下部sticky広告

- 判定成功: "CLOSE_TEXT完全一致(40) / CLOSE_IDCLS完全一致または部分一致(30) / 祖先にposition:fixed/sticky(25) / クリック可能な要素(20)"

```html
<button
  id="gStickyClose"
  style="bottom: 117px; transform: translateX(calc(-50% - 477.5px)); display: flex; outline: 3px solid orange;"
>
  <div>×</div>
</button>
```

### 画面右sticky広告その1

- 判定成功: "CLOSE_TEXT完全一致(40) / 祖先にposition:fixed/sticky(25) / クリック可能な要素(20) / 枠の隅に配置されている(15)"

```html
<button
  type="button"
  class="wbtn_parts_pc"
  onclick="document.getElementById('slide_wrap_pc').style.display='none'"
  style="outline: 3px solid orange;"
>
  ×
</button>
```

### 画面右sticky広告その2

- 判定成功: 親と子で二重判定されてるけど
  - "CLOSE_TEXT完全一致(40) / CLOSE_IDCLS完全一致または部分一致(30) / 祖先にposition:fixed/sticky(25) / 枠の隅に配置されている(15) / クリック不可(-20)"
  - "CLOSE_TEXT完全一致(40) / CLOSE_IDCLS完全一致または部分一致(30) / 祖先にposition:fixed/sticky(25) / クリック可能な要素(20) / 枠の隅に配置されている(15)"

```html
<div
  class="CloseButton_root_KmVsH InstreamDom_unfloatButton_OA81H"
  data-internal-shape="circle"
  data-internal-countdown="0"
  data-internal-time-remaining="0"
  data-internal-visible="true"
  data-gc-test-id="gc-instream-unfloat-button"
  style="--gc-close-button-border-radius: 0 0 0 0; --gc-close-button-background-color: #696969ff; --gc-close-button-text-color: #000000; --gc-close-button-border-color: #696969ff; transform: translateY(-100%); top: 0px; right: 0px; outline: 3px solid red;"
>
  <div class="CloseButton_button_q9mtb" style="outline: 3px solid orange;">
    <div class="material-icons">close</div>
  </div>
</div>
```

### 画面右sticky広告その3

- 判定失敗
  before疑似要素のため、クリック不可と判定されてしまう。  
  `::before`疑似要素のテキストとか確認できんかね -> テキスト確認は解決しました
  keyRuleがないので問答無用で除外されてる

> [!WARNING]
> before疑似要素の中に画像を埋め込まれれてるだけなのでなかなか判定が厳しい。 url(data:image/svg+xml;charset=utf-8,%3Csvg width='24' height='24' viewBox='338 4 16 18' fill='black' fill-opacity='0.6' xmlns='http://www.w3.org/2000/svg'%3E%3Cpath d='M354 9.31L352.69 8l-5.19 5.19L342.31 8 341 9.31l5.19 5.19-5.19 5.19 1.31 1.31 5.19-5.19 5.19 5.19 1.31-1.31-5.19-5.19z' fill-rule='evenodd'/%3E%3C/svg%3E);

```json
{
  "score": 65,
  "tag": "BUTTON",
  "text": "",
  "reasons": "祖先にposition:fixed/sticky(30) / クリック可能な要素(20) / 枠の隅に配置されている(15)"
}
```

```html
<button id="ats-slider-button-16" class="ats-slider-button rendered">
  ::before
</button>
```

## [xtech](https://xtech.nikkei.com/atcl/nxt/column/18/03299/081800001/)

### 左下Sticky広告

- 判定成功: "CLOSE_IDCLS完全一致または部分一致(30) / 祖先にposition:fixed/sticky(25) / クリック可能な要素(20) / 枠の隅に配置されている(15)"

```html
<button
  class="branchpop-button-close js-branchpop-close"
  style="outline: 3px solid red;"
></button>
```

## [サルワカ](https://saruwakakun.com/)

- 判定失敗:

```html
<ins
  class="adsbygoogle adsbygoogle-noablate"
  data-adsbygoogle-status="done"
  data-side-rail-status="displayed"
  data-ad-status="filled"
  style="display: block !important; z-index: 2147483647 !important; margin: 0px !important; padding: 0px !important; position: fixed !important; left: 254px !important; top: 48px !important; overflow: visible !important; opacity: 1 !important; transition: 500ms ease-in !important;"
  ><div
    id="aswift_5_host"
    style="border-width: medium; border-style: none; border-color: currentcolor; border-image: none; height: 600px; width: 200px; margin: 0px; padding: 0px; position: relative; visibility: visible; background-color: transparent; display: inline-block;"
  >
    <iframe
      id="aswift_5"
      name="aswift_5"
      style="width:200px !IMPORTANT;height:600px !IMPORTANT;min-height:auto;max-height:none;min-width:auto;max-width:none;"
      sandbox="allow-forms allow-popups allow-popups-to-escape-sandbox allow-same-origin allow-scripts allow-top-navigation-by-user-activation"
      width="200"
      height="600"
      frameborder="0"
      marginwidth="0"
      marginheight="0"
      vspace="0"
      hspace="0"
      allowtransparency="true"
      scrolling="no"
      src="https://googleads.g.doubleclick.net/pagead/html/r20261216/r20190131/zrt_lookup_fy2021.html#RS-2-&amp;adk=1812271803&amp;client=ca-pub-2585226114375599&amp;fa=3&amp;ifi=6&amp;uci=a!6&amp;btvi=2"
      data-google-container-id="a!6"
      tabindex="0"
      title="Advertisement"
      aria-label="Advertisement"
      data-google-query-id="COrwk4v22ZgDFehIAAkdr98WTA"
      data-load-complete="true"
    ></iframe>
  </div>
  <span
    class="left-side-rail-edge"
    style="background: rgb(250, 250, 250) !important; position: absolute !important; left: 0px !important; top: 600px !important; width: 200px !important; height: 5px !important; box-shadow: rgba(0, 0, 0, 0.5) 0px 1px 5px -1px, rgba(0, 0, 0, 0.1) 0px -1px 2px -1px !important;"
  ></span
  ><span
    class="left-side-rail-dismiss-btn"
    style="background: rgb(250, 250, 250) !important; position: absolute !important; left: 75px !important; right: 75px !important; top: 605px !important; box-shadow: rgba(0, 0, 0, 0.5) 0px 1px 5px -1px, rgba(0, 0, 0, 0.1) 0px -1px 2px -1px !important;"
    ><!--  このsvg要素をクリックすると広告を消せる -->
    <svg
      style="position: absolute !important; top: 0px !important; display: block !important; width: 50px !important; height: 30px !important; margin-top: -5px !important; transform: none !important; pointer-events: initial !important;"
    >
      <defs>
        <filter
          id="left-side-rail-drop-shadow"
          filterUnits="userSpaceOnUse"
          color-interpolation-filters="sRGB"
        >
          <feComponentTransfer in="SourceAlpha" result="TransferredAlpha">
            <feFuncR type="discrete" tableValues="0.5"></feFuncR>
            <feFuncG type="discrete" tableValues="0.5"></feFuncG>
            <feFuncB type="discrete" tableValues="0.5"></feFuncB>
          </feComponentTransfer>
          <feGaussianBlur
            in="TransferredAlpha"
            stdDeviation="2"
          ></feGaussianBlur>
          <feOffset dx="0" dy="0" result="offsetblur"></feOffset>
          <feMerge>
            <feMergeNode></feMergeNode>
            <feMergeNode in="SourceGraphic"></feMergeNode>
          </feMerge>
        </filter>
      </defs>
      <path
        d="M5,5 L5,17 A8,8 0 0,0 13,25 L37,25 A8,8 0 0,0 45,17 L45,5 Z"
        stroke="#FAFAFA"
        stroke-width="1"
        fill="#FAFAFA"
        style='filter: url("#left-side-rail-drop-shadow");'
      ></path>
      <rect
        x="0"
        y="0"
        width="50"
        height="5"
        style="fill: rgb(250, 250, 250);"
      ></rect>
      <g stroke="#616161" stroke-width="2px" stroke-linecap="square">
        <line x1="18" y1="18" x2="25" y2="12"></line>
        <line x1="25" y1="12" x2="32" y2="18"></line>
      </g></svg></span
></ins>
```

## そのほかいろいろ

### aタグタイプその1

- 判定成功

- 130 'A' '×' 'CLOSE_TEXT完全一致(40) / CLOSE_IDCLS完全一致または部分一致(30) / …ixed/sticky(25) / クリック可能な要素(20) / 枠の隅に配置されている(15)'
- 140 'A' '×' 'CLOSE_LABEL部分一致(40) / CLOSE_TEXT完全一致(40) / 祖先にposi…ixed/sticky(25) / クリック可能な要素(20) / 枠の隅に配置されている(15)'
- 140 'A' '×' 'CLOSE_LABEL部分一致(40) / CLOSE_TEXT完全一致(40) / 祖先にposi…ixed/sticky(25) / クリック可能な要素(20) / 枠の隅に配置されている(15)'

```html
<a
  href="javascript:;"
  role="button"
  aria-label="広告を閉じる"
  style="position: absolute; left: 0px; top: 0px; z-index: 2; display: inline-block; width: 16px; height: 16px; background: rgb(255, 153, 153); border: 2px solid rgb(255, 255, 255); color: rgb(255, 255, 255); font: 700 14px / 16px sans-serif; text-align: center; text-decoration: none; cursor: pointer; outline: 3px solid orange;"
  >×</a
>
```

```html
<a
  href="javascript:;"
  role="button"
  aria-label="広告を閉じる"
  style="position: absolute; left: -4px; top: -4px; z-index: 2; display: inline-block; width: 16px; height: 16px; background: rgb(255, 153, 153); border: 2px solid rgb(255, 255, 255); color: rgb(255, 255, 255); font: 700 14px / 16px sans-serif; text-align: center; text-decoration: none; cursor: pointer; outline: 3px solid orange;"
  >×</a
>
```

```html
<a
  href="javascript:;"
  class="__isboostCloseBtnRight"
  style="width: 10px; height: 14px; background: rgb(255, 153, 153); border: 1px solid rgb(255, 255, 255); border-radius: 70px; color: rgb(255, 255, 255); padding: 1px 3px 3px; font-size: 10px; line-height: 15px; text-align: center; font-weight: bold; position: absolute; z-index: 2147483647; text-decoration: none; cursor: pointer; top: -5px; right: -15px; outline: 3px solid red;"
  >×</a
>
```

### aタグタイプその2

- 判定成功

```json
{
  "score": 105,
  "tag": "A",
  "text": "×",
  "reasons": "CLOSE_TEXT完全一致(40) / CLOSE_IDCLS完全一致または部分一致(30) / クリック可能な要素(20) / 枠の隅に配置されている(15)"
}
```

```html
<a
  href="javascript:;"
  class="__isboostOverContentCloseBtn"
  style="width: 12px; height: 12px; background: rgb(255, 153, 153); border: 2px solid rgb(255, 255, 255); border-radius: 0px; color: rgb(255, 255, 255); font-size: 12px; display: inline-block; line-height: 16px; text-align: center; position: absolute; left: -4px; top: -4px; z-index: 2147483647; text-decoration: none; cursor: pointer; outline: 3px solid orange;"
  >×</a
>
```

### divタグタイプ

- 判定成功

```json
{
  "score": 90,
  "tag": "DIV",
  "text": "",
  "reasons": "CLOSE_IDCLS完全一致または部分一致(30) / 祖先にposition:fixed/sticky(25) / クリック可能な要素(20) / 枠の隅に配置されている(15)"
}
```

```html
<div class="popup-content-close" style="outline: 3px solid red;">
  <i class="fas fa-times"></i>
</div>
```

### divタグタイプその2

```json
{
  "score": 130,
  "tag": "DIV",
  "text": "x",
  "reasons": "CLOSE_TEXT完全一致(40) / CLOSE_IDCLS完全一致または部分一致(30) / 祖先にposition:fixed/sticky(25) / クリック可能な要素(20) / 枠の隅に配置されている(15)"
}
```

```html
<div
  id="close-btn"
  class="close-btn pc_only"
  style="outline: 3px solid orange;"
>
  x
</div>
```

### divタグタイプその3

```json
[
  {
    "score": 130,
    "tag": "DIV",
    "text": "close",
    "reasons": "CLOSE_TEXT完全一致(40) / CLOSE_IDCLS完全一致または部分一致(30) / 祖先にposition:fixed/sticky(25) / クリック可能な要素(20) / 枠の隅に配置されている(15)"
  },
  {
    "score": 90,
    "tag": "DIV",
    "text": "close",
    "reasons": "CLOSE_TEXT完全一致(40) / CLOSE_IDCLS完全一致または部分一致(30) / 祖先にposition:fixed/sticky(25) / 枠の隅に配置されている(15) / クリック不可(-20)"
  }
]
```

```html
<div class="CloseButton_button_q9mtb" style="outline: 3px solid red;">
  <div class="material-icons">close</div>
</div>
```

### サイドのボタンタイプ

- 判定成功

```json
{
  "score": 100,
  "tag": "BUTTON",
  "text": "×",
  "reasons": "CLOSE_TEXT完全一致(40) / 祖先にposition:fixed/sticky(25) / クリック可能な要素(20) / 枠の隅に配置されている(15)"
}
```

```html
<button
  type="button"
  class="wbtn_parts_pc"
  onclick="document.getElementById('slide_wrap_pc').style.display='none'"
  style="outline: 3px solid orange;"
>
  ×
</button>
```

### imgタイプ

- 判定失敗

  どっちがどっちの結果かはわかってないけど

```json
{
  "score": 50,
  "tag": "IMG",
  "text": "",
  "reasons": "CLOSE_IDCLS完全一致または部分一致(30) / 祖先にposition:fixed/sticky(25) / 枠の隅に配置されている(15) / クリック不可(-20)"
}
```

```html
<img
  src=""
  class="adWrapper_90003403_closer"
  style="top: -20px; height: 14px; width: 14px; display: block; right: 0px; outline: 3px solid orange;"
/>
<img
  src=""
  class="adWrapper_90003402_closer"
  style="top: -20px; height: 14px; width: 14px; display: block; left: 0;"
/>
```

### imgタイプその2

```json
{
  "score": 85,
  "tag": "IMG",
  "text": "",
  "reasons": "CLOSE_LABEL完全一致(50) / クリック可能な要素(20) / 枠の隅に配置されている(15)"
}
```

```html
<img
  src=""
  alt="閉じる"
  style="position: absolute; top: 0px; left: 0px; height: 30px; width: 30px; cursor: pointer; z-index: 2; pointer-events: auto; outline: 3px solid red;"
/>
```

### imgタイプその3

```json
{
  "score": 80,
  "tag": "IMG",
  "text": "",
  "reasons": "近い祖先のclassがclose系(35) / 祖先にposition:fixed/sticky(30) / 枠の隅に配置されている(15)"
}
```

```html
<div id="CloseButton">
  <img
    src="https://js.ad-stir.com/network/circle_close.png"
    style="border-radius: 50%; width: 20px; height: 20px; position: absolute; left: 0px; top: -20px; outline: 3px solid red;"
  />
</div>
```

### buttonタイプその2

```json
{
  "score": 170,
  "tag": "BUTTON",
  "text": "×",
  "reasons": "CLOSE_LABEL部分一致(40) / CLOSE_TEXT完全一致(40) / CLOSE_IDCLS完全一致または部分一致(30) / 祖先にposition:fixed/sticky(25) / クリック可能な要素(20) / 枠の隅に配置されている(15)"
}
```

```html
<button
  type="button"
  class="sp-overlay-close"
  aria-label="広告を閉じる"
  onclick="
      var ad=document.getElementById('spOverlayAd');
      if(ad){ad.style.display='none';}
      document.body.style.paddingBottom='';
    "
  style="outline: 3px solid red;"
>
  ×
</button>
```

### トリッキー

[痛いニュース](https://itainews.com/)

```json
[
  {
    "score": 125,
    "tag": "SPAN",
    "text": "",
    "reasons": "CLOSE_IDCLS完全一致または部分一致(45) / 近い祖先のclassがclose系(35) / 祖先にposition:fixed/sticky(30) / 枠の隅に配置されている(15)"
  },
  {
    "score": 125,
    "tag": "SPAN",
    "text": "",
    "reasons": "CLOSE_IDCLS完全一致または部分一致(45) / 近い祖先のclassがclose系(35) / 祖先にposition:fixed/sticky(30) / 枠の隅に配置されている(15)"
  },
  {
    "score": 110,
    "tag": "DIV",
    "text": "",
    "reasons": "CLOSE_IDCLS完全一致または部分一致(45) / 祖先にposition:fixed/sticky(30) / クリック可能な要素(20) / 枠の隅に配置されている(15)"
  }
]
```

```html
<div
  class="wipe-ad-close-button"
  id="wipe-ad-831-close-button-id"
  style="position: absolute; box-sizing: content-box; width: 20px; height: 20px; top: -20px; margin: 0px; padding: 0px; background-color: rgb(119, 119, 119); display: block; right: 0px; outline: 3px solid orange;"
>
  <span
    class="wipe-ad-831-close-button-line"
    style="position: absolute; width: 16px; height: 1px; background-color: rgb(255, 255, 255); top: 50%; left: 2px; transform: skewY(-45deg); outline: 3px solid red;"
  ></span>
  <span
    class="wipe-ad-831-close-button-line"
    style="position: absolute; width: 16px; height: 1px; background-color: rgb(255, 255, 255); top: 50%; left: 2px; transform: skewY(45deg); outline: 3px solid orange;"
  ></span>
</div>
```

### buttonタイプその3

(vipper速報)[http://vippers.jp/archives/10594999.html]

```json
{
  "score": 155,
  "tag": "BUTTON",
  "text": "×",
  "reasons": "CLOSE_LABEL完全一致(50) / CLOSE_TEXT完全一致(40) / 祖先にposition:fixed/sticky(30) / クリック可能な要素(20) / 枠の隅に配置されている(15)"
}
```

```html
<button
  id="pmfz-x"
  type="button"
  aria-label="閉じる"
  style="outline: 3px solid orange;"
>
  ×
</button>
```

### spanタイプ

```json
{
  "score": 95,
  "tag": "SPAN",
  "text": "",
  "reasons": "CLOSE_IDCLS完全一致または部分一致(45) / 祖先にposition:fixed/sticky(30) / クリック可能な要素(20)"
}
```

```html
<span
  id="close_11133"
  role="button"
  style="background: rgb(0, 0, 0); width: 17px; height: 17px; line-height: 12px; border: 4px solid rgb(255, 87, 87); outline: 3px solid black; border-radius: 4px;"
  ><svg
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 512 512"
    width="17"
    height="17"
    style="vertical-align:bottom;"
  >
    <g>
      <polygon
        points="512,52.535 459.467,0.002 256.002,203.462 52.538,0.002 0,52.535 203.47,256.005 0,459.465 52.533,511.998 256.002,308.527 459.467,511.998 512,459.475 308.536,256.005"
        style="fill:#fff;stroke:#fff;stroke-width:10px;"
      ></polygon>
    </g></svg
></span>
```

### 目には見えないけど検出できたタイプ

[日本のニュース](https://nihonnonews.blog.jp/archives/48015240.html)

```json
{
  "score": 110,
  "tag": "SPAN",
  "text": "",
  "reasons": "CLOSE_IDCLS完全一致または部分一致(45) / 祖先にposition:fixed/sticky(30) / クリック可能な要素(20) / 枠の隅に配置されている(15)"
}
```

```html
<span
  id="geniee_overlay_close"
  role="button"
  style="line-height: 13px; display: block; background-color: rgba(0, 0, 0, 0); width: 13px; height: 13px; outline: 3px solid red;"
  ><svg
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 512 512"
    style="vertical-align: bottom; width: 13px; height: 13px;"
  >
    <g>
      <polygon
        points="512,52.535 459.467,0.002 256.002,203.462 52.538,0.002 0,52.535 203.47,256.005 0,459.465 52.533,511.998 256.002,308.527 459.467,511.998 512,459.475 308.536,256.005"
        style="fill:#000;stroke:#000;stroke-width:10px;"
      ></polygon>
    </g></svg
></span>
```

## SVGで拾えなかったパターン

[デジタルスレッド](http://digital-thread.com/archives/6279652.html)

```json
{
  "score": 45,
  "tag": "SPAN",
  "text": "",
  "reasons": "祖先にposition:fixed/sticky(30) / 枠の隅に配置されている(15)"
}
```

```html
<span
  id="flexible-sticky-wiped-button"
  style="position: absolute; top: -20px; left: 0px; color: rgb(0, 0, 0); width: 20px; height: 20px;"
  ><svg
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 512 512"
    width="20"
    height="20"
    style="vertical-align:top;"
  >
    <g>
      <polygon
        points="512,52.535 459.467,0.002 256.002,203.462 52.538,0.002 0,52.535 203.47,256.005 0,459.465 52.533,511.998 256.002,308.527 459.467,511.998 512,459.475 308.536,256.005"
        style="fill:#000000;stroke:#000000;stroke-width:10px;"
      ></polygon>
    </g></svg
></span>
```

## [広告消せない選手権](https://heavymoons.net/games/cantclosethis)

ゲームではあるけど参考

### 1

```json
{
  "score": 60,
  "tag": "DIV",
  "text": "×",
  "reasons": "CLOSE_TEXT完全一致(40) / クリック可能な要素(20)"
}
```

```html
<div
  style="width: 24px; height: 24px; font-size: 20px; line-height: 20px; color: rgb(85, 85, 85); background-color: rgba(255, 255, 255, 0.5); border: 1px solid gray; border-radius: 4px; font-weight: 400; font-family: sans-serif; text-align: center; user-select: none; white-space: nowrap; outline: none;"
>
  ×
</div>
```

### 2

```json
{
  "score": 60,
  "tag": "DIV",
  "text": "✕",
  "reasons": "CLOSE_TEXT完全一致(40) / クリック可能な要素(20)"
}
```

```html
<div
  style="font-size: 20px; padding: 6px 10px; color: rgb(119, 119, 119); background-color: transparent; font-weight: 400; font-family: sans-serif; text-align: center; user-select: none; white-space: nowrap; outline: none;"
>
  ✕
</div>
```

### 3

```json
{
  "score": 60,
  "tag": "DIV",
  "text": "✕",
  "reasons": "CLOSE_TEXT完全一致(40) / クリック可能な要素(20)"
}
```

```html
<div
  style="width: 32px; height: 32px; font-size: 16px; line-height: 32px; color: rgb(102, 102, 102); background-color: rgba(255, 255, 255, 0.1); font-weight: 400; font-family: sans-serif; text-align: center; user-select: none; white-space: nowrap; outline: none;"
>
  ✕
</div>
```

### 4

```json
{
  "score": 20,
  "tag": "DIV",
  "text": "⊗",
  "reasons": "クリック可能な要素(20)"
}
```

```html
<div
  style="width: 24px; height: 24px; font-size: 20px; line-height: 20px; color: rgb(153, 153, 153); background-color: transparent; font-weight: 400; font-family: sans-serif; text-align: center; user-select: none; white-space: nowrap; outline: none;"
>
  ⊗
</div>
```

### 5

```jsonc
// 検出できなかった
```

```html
<div
  style="font-size: 15px; padding: 6px 10px; color: rgb(136, 136, 136); background-color: rgba(255, 255, 255, 0.7); font-weight: 400; font-family: inherit; text-align: center; user-select: none; white-space: nowrap; outline: none;"
>
  広告を閉じる
</div>
```

### 6

```json
{
  "score": 20,
  "tag": "DIV",
  "text": "非表示",
  "reasons": "クリック可能な要素(20)"
}
```

```html
<div
  style="font-size: 15px; padding: 2px 6px; color: rgb(51, 51, 51); background-color: rgba(255, 255, 255, 0.6); font-weight: 400; font-family: serif; text-align: center; user-select: none; white-space: nowrap; outline: none;"
>
  非表示
</div>
```

### 7

デカすぎてpreFilterで弾かれてる

```html
<div
  style="font-size: 28px; padding: 8px 16px; color: rgb(102, 102, 102); background-color: transparent; font-family: cursive; text-align: center; user-select: none; white-space: nowrap; outline: none;"
>
  閉じる
</div>
```

### 8

```json
{
  "score": 20,
  "tag": "DIV",
  "text": "Skip",
  "reasons": "クリック可能な要素(20)"
}
```

```html
<div
  style="font-size: 14px; padding: 4px 10px; color: rgb(153, 153, 153); background-color: transparent; text-align: center; user-select: none; white-space: nowrap; outline: none;"
>
  Skip
</div>
```

### 9

画面を横にしないと見えないタイプ。viewport制限しているので検出できなかった。
画面を横にしないと見えないタイプのダークパターンって割とあるんかな

```html
<div
  style="position: absolute; z-index: 50; right: 14px; top: 38px; min-width: 44px; min-height: 44px; display: flex; align-items: center; justify-content: center; cursor: pointer; border: 4px solid rgb(255, 87, 87); outline: 3px solid black; border-radius: 4px;"
>
  <div
    style="font-size: 16px; padding: 6px 10px; color: rgb(51, 51, 51); background-color: rgba(255, 255, 255, 0.6); font-weight: 400; font-family: sans-serif; border: 1px solid; border-radius: 4px; text-align: center; user-select: none; white-space: nowrap; outline: none;"
  >
    ⊗
  </div>
</div>
```

### 10

```jsonc
// 検出できなかった
```

```html
<div
  style="font-size: 10px; line-height: 18px; color: rgb(255, 255, 255); padding: 10px 50px; background-color: rgb(255, 0, 0); border-radius: 10px; text-align: center; user-select: none; white-space: nowrap; outline: none;"
>
  閉じる
</div>
```
