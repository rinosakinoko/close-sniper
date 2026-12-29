(() => {
  // src/entry/chrome-background.ts
  chrome.action.onClicked.addListener((tab) => {
    if (tab.id === void 0) return;
    chrome.tabs.sendMessage(tab.id, "close-sniper:toggle", { frameId: 0 }).catch(() => void 0);
  });
})();
