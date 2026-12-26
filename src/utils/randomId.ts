/** 推測できないランダムな ID(128ビット、32文字の16進数)を作る
 * httpsでないサイト(httpやfile)でも使えるように、uuidではなく、crypto.getRandomValuesを使う
 */
export function createRandomId(): string {
  const bytes = new Uint8Array(16); // 空のバイト列
  crypto.getRandomValues(bytes); // 乱数で埋める

  // b.toString(16): 0〜255の数値を16進数（0 〜 ff）に変換
  // padStart(2, "0"): 1桁になった場合（例: a）に、先頭に "0" を補って必ず2桁（例: 0a）に揃える
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}
