# chromeとuserscripts向けのCloseSniper

## Lite版との違い

- クロスドメインのiframeも貫通して検出/閉じることができる
  - これが一番の違い
- eventListnerをモンキーパッチして、判定精度を上げる

> [!NOTE]
> 今思ったけど、Lite版もモンキーパッチしてもいいかも？ページ開いた直後には効かないけど、Lite版を起動したあとに出てきた広告のeventListenerは拾えそう？？

## iframe貫通
