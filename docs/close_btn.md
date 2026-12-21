# a

## iframe内で発見

`::before`要素で「広告を閉じる」と書いてあった。こすいぜ

```html
<div id="pfx_interstitial_close_wrapper">
  <div id="pfx_interstitial_close" style="display:block !important"></div>
</div>
```

## Xのボタンを誤判定

Xへ共有するってボタンを誤判定

```json
{
  "tag": "SPAN",
  "score": 110,
  "reason": "CLOSE_IDCLS完全一致または部分一致(45), 祖先にposition:fixed/sticky(30), クリック可能な要素(20), 枠の隅に配置されている(15)",
  "elem": {},
  "text": ""
}
```

```html
<span
  class="SnsIcon SnsIcon-x btn-icon close-sniper-candidate"
  aria-hidden="true"
  data-v-b08e6f81=""
  data-v-a877b754=""
></span>
```
