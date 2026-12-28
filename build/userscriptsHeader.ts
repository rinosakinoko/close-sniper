// iOS の Userscripts アプリ(quoid/userscripts)向けのヘッダーを生成する。
// esbuild の banner.js に渡して、ビルドした .user.js の先頭に付ける想定。
//
// 配布するスクリプトは2本:
//   - close-sniper.user.js      本体(必須)。content world で動く
//   - close-sniper-hook.user.js hook 強化パック(任意)。page world で動く
// Userscripts アプリでは 1 本のスクリプトにつき world を 1 つしか選べないので分けている。
//
// それぞれ、更新の確認用に .meta.js(ヘッダーだけのファイル)も書き出す。
//   - close-sniper.meta.js
//   - close-sniper-hook.meta.js

import pkg from "../package.json" with { type: "json" };
import { generateLicenseHeader } from "./helper.ts";

type HeaderEntry = [key: string, value: string];

/**
 * ビルド済みファイルの置き場所(リポジトリの dist/ios-userscripts/)。
 * github.com/.../tree/main/... は HTML のページなので、ファイルそのものを返す
 * raw.githubusercontent.com の URL に変換して使う。
 *   https://github.com/rinosakinoko/close-sniper
 *   → https://raw.githubusercontent.com/rinosakinoko/close-sniper/main/dist/ios-userscripts
 * ※ raw.githubusercontent.com は数分キャッシュされるので、push 直後は古い版が返ることがある
 */
const DIST_BASE = `${pkg.homepage.replace(
  "https://github.com/",
  "https://raw.githubusercontent.com/",
)}/main/dist/ios-userscripts`;

/**
 * ヘッダーの各行を整形する。
 * キーの幅をそろえておくと、アプリのエディタで開いたときに読みやすい
 */
const formatHeader = (entries: HeaderEntry[]) =>
  [
    "// ==UserScript==",
    ...entries.map(([k, v]) => `// ${`@${k}`.padEnd(14)} ${v}`),
    "// ==/UserScript==",
  ].join("\n");

/**
 * アプリの一覧に表示される名前。
 * デバッグ版は名前を変えて、本番版とは別のスクリプトとして扱われるようにする
 */
const scriptName = (name: string, isDebug: boolean) =>
  isDebug ? `${name} [DEBUG]` : name;

/**
 * 更新の確認先。
 * - updateURL:   .meta.js を指す。アプリはここの @version を見て、新しければ更新する
 * - downloadURL: .user.js を指す。更新するときに取り直す本体
 * デバッグ版では出さない(本番版で上書きされないようにするため)
 */
const updateEntries = (fileBase: string, isDebug: boolean): HeaderEntry[] =>
  isDebug
    ? []
    : [
        ["updateURL", `${DIST_BASE}/${fileBase}.meta.js`],
        ["downloadURL", `${DIST_BASE}/${fileBase}.user.js`],
      ];

// ─────────────────────────────────────────────
// 本体
// ─────────────────────────────────────────────

const mainEntries = (isDebug: boolean): HeaderEntry[] => [
  // ── 基本情報 ─────────────────────────────

  // アプリのスクリプト一覧に表示される名前。
  // ブックマークレット(Lite)はこの一覧に並ばないので、Elite と付けて区別する必要はない
  ["name", scriptName(pkg.displayName, isDebug)],

  // 同じ名前のスクリプトを区別するための識別子。リポジトリの URL にしておくのが一般的
  ["namespace", pkg.homepage],

  // 更新の判定に使われる。package.json と必ず一致させる
  ["version", pkg.version],

  ["description", pkg.description],
  ["author", "rinosakinoko"],

  // ライセンスを機械的に読み取れるようにする
  ["license", "MIT"],
  ["homepageURL", pkg.homepage],
  ["supportURL", `${pkg.homepage}/issues`],

  // 更新の確認先(デバッグ版では出さない)
  ...updateEntries("close-sniper", isDebug),

  // ── どこで動かすか ───────────────────────────

  // http / https のすべてのページで動かす
  ["match", "*://*/*"],

  // @noframes は付けない。
  // 付けないことで iframe(クロスオリジンの広告枠を含む)の中でも実行され、
  // 各フレームに FrameAgent が入る。
  // ただし about:blank / srcdoc の iframe には入らないので、
  // そこは親フレームの walkDocs が中を探す(data-cs-agent の目印がないため)

  // ── いつ、どの world で動かすか ─────────────────────

  // ページのスクリプトより先に実行する(data-cs-agent の目印を早めに付けるため)。
  // 検証の結果、トップのフレームでは document-start が効くが、
  // 子フレームでは注入が遅れる(interactive / complete になる)ことが分かっている
  ["run-at", "document-start"],

  // content world で動かす。ページからは変数や関数に触れられない。
  // CSP の影響も受けない
  ["inject-into", "content"],

  // GM API は使わない。
  // フレーム間の通信は postMessage だけで完結させているため
  ["grant", "none"],
];

/** 本体の .meta.js の中身(ヘッダーだけ) */
export const generateMainUserscriptMeta = (isDebug: boolean = false) =>
  formatHeader(mainEntries(isDebug)) + "\n";

/** 本体の .user.js の先頭に付けるもの(ヘッダー + ライセンスコメント) */
export const generateMainUserscriptHeader = (isDebug: boolean = false) =>
  [
    formatHeader(mainEntries(isDebug)),
    generateLicenseHeader("Elite (iOS Userscripts)", isDebug),
  ].join("\n");

// ─────────────────────────────────────────────
// hook 強化パック(任意)
// 入れると、listener だけで作られた × ボタンの判定精度が上がる。入れなくても本体は動く
// ─────────────────────────────────────────────

const hookEntries = (isDebug: boolean): HeaderEntry[] => [
  ["name", scriptName(`${pkg.displayName} Hook Pack`, isDebug)],
  ["namespace", pkg.homepage],
  ["version", pkg.version],
  [
    "description",
    `${pkg.displayName} の判定強化パック。listener だけで作られた閉じるボタンも見つけやすくします`,
  ],
  ["author", "rinosakinoko"],
  ["license", "MIT"],
  ["homepageURL", pkg.homepage],
  ["supportURL", `${pkg.homepage}/issues`],
  ...updateEntries("close-sniper-hook", isDebug),

  ["match", "*://*/*"],
  // 本体と同じく @noframes は付けない(iframe の中でも addEventListener を差し替える)

  // ページのスクリプトが addEventListener を呼ぶより先に差し替える必要があるので、
  // 必ず document-start にする
  ["run-at", "document-start"],

  // page world で動かす。content world では差し替えがページ側に効かない。
  // Userscripts アプリは closed Shadow DOM の中に <script> を差し込む方式なので、
  // CSP が厳しいサイトではこのスクリプトだけが動かない(本体は影響を受けない)
  ["inject-into", "page"],

  // @grant に none 以外を書くと、@inject-into が content に戻されてしまうので必ず none にする
  ["grant", "none"],
];

/** hook の .meta.js の中身(ヘッダーだけ) */
export const generateHookUserscriptMeta = (isDebug: boolean = false) =>
  formatHeader(hookEntries(isDebug)) + "\n";

/** hook の .user.js の先頭に付けるもの(ヘッダー + ライセンスコメント) */
export const generateHookUserscriptHeader = (isDebug: boolean = false) =>
  [
    formatHeader(hookEntries(isDebug)),
    generateLicenseHeader("Elite Hook (iOS Userscripts)", isDebug),
  ].join("\n");
