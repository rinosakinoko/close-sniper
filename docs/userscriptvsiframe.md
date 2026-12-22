1. Userscriptをすべての iframe に注入する基本設定

メタデータブロック（スクリプト冒頭のコメント）を以下のように設定します。

```javascript
// ==UserScript==
// @name All Frames Injector
// @match _://_/\*
// @run-at document-idle
// @grant none
// ==/UserScript==

// @noframes と書くと親ページ（top）だけで動くようになるので、絶対に書かない！

if (window.top === window.self) {
  // 親ページ（トップフレーム）での処理
  console.log("ここは親ページです");
} else {
  // すべての iframe（クロスオリジン・about:blank含む）の中での処理
  console.log("ここは iframe の中です:", location.href);
}
```

- ポイント1（@noframes を書かない）： Userscriptはデフォルトで「ページ内のすべてのフレーム（iframe）」に対して同じスクリプトをそれぞれ個別に注入します。window.top === window.self で「今自分が親にいるのか、iframe の中にいるのか」を分岐させるのが定石です。
- ポイント2（about:blank への対応）： Tampermonkey や Violentmonkey などの主要なマネージャは、親ページが @match に合致していれば、その中にある about:blank や about:srcdoc にも自動的にスクリプトを注入してくれます（※SafariのiOS向けUserscriptアプリなど、一部の環境では about:blank への自動注入が効かないケースもあります）。(**検証結果、UserScriptsアプリでは、about:blank の iframe にも自動注入されることを確認済み。**)

1. 親フレームと iframe 間でやり取りする方法

Chrome拡張の chrome.runtime.sendMessage の代わりに、Userscriptでは主に次の2つの方法を使います。

### 方法A：window.postMessage を使う（一番シンプル・標準的）

sandbox で別オリジンになっていても、window.top.postMessage() を使えば親フレームへ安全にデータを送れます。

```javascript
// 【iframe 側】親ページへメッセージを送る
window.top.postMessage({ type: "MY_SCRIPT_MSG", text: "見つけました" }, "\*");

// 【親ページ側】iframe からのメッセージを受け取る
window.addEventListener("message", (event) => {
  if (event.data?.type === "MY_SCRIPT_MSG") {
    console.log("iframeからの通知:", event.data.text);
  }
});
```

- ※親から特定の iframe に送り返す場合は iframe.contentWindow.postMessage(...) を使います。

### 方法B：GM_setValue + GM_addValueChangeListener を使う（特権API）

「サイトの元々の postMessage 処理と混ざるのを避けたい」「すべてのフレームで状態をリアルタイム共有したい」場合は、Userscript特有のストレージ監視機能を使います（メタデータに @grant GM_setValue と @grant GM_addValueChangeListener の追記が必要です）。

```javascript
// 【iframe 側】値を書き込む
GM_setValue("shared_event", { time: Date.now(), found: true });

// 【親ページ側】値が変わった瞬間を検知する
GM_addValueChangeListener("shared_event", (name, oldVal, newVal, remote) => {
  if (remote) {
    // 別のフレーム（または別タブ）からの変更のみ反応
    console.log("別フレームから通知を受信:", newVal);
  }
});
```

- **※なお、後から動的に生成された iframe であっても、ブラウザがフレームを読み込んだタイミングでUserscriptマネージャが自動的にスクリプトを注入してくれるため、Chrome拡張の chrome.scripting のように手動で再注入する処理は基本的に不要です。**
