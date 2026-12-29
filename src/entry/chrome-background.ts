// アイコンのクリックやショートカットを、トップのフレームに伝えるだけ
chrome.action.onClicked.addListener((tab) => {
  if (tab.id === undefined) return;
  chrome.tabs
    .sendMessage(tab.id, "close-sniper:toggle", { frameId: 0 })
    // chrome:// など、スクリプトを入れられないページでは失敗するので無視する
    .catch(() => undefined);
});
