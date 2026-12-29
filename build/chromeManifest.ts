// scripts/chromeManifest.ts
// Chrome 拡張機能(Manifest V3)の manifest.json を生成する。
// ビルド時に呼び出し、出力先(dist/chrome/manifest.json など)に書き出す想定。

import pkg from "../package.json" with { type: "json" };

/**
 * Chrome 拡張の manifest.json の中身を文字列で返す
 * @param js content_scripts に指定する JS ファイルの配列(dist からの相対パス)
 * @returns 整形済みの JSON 文字列
 */
export const generateChromeManifestJson = (js: string[]) => {
  return JSON.stringify(
    {
      // ── 基本情報 ─────────────────────────────

      manifest_version: 3,
      name: pkg.displayName,
      // 数字とドットだけ(例: "0.1.0")。"0.1.0-beta" のような形は使えない。
      // 表示用に別の表記を使いたい場合は version_name を追加する
      version: pkg.version,
      // ストアや拡張機能の一覧に表示される説明。132 文字以内
      description: pkg.description,

      // ストアへの公開に必須。用意できたらコメント解除して！
      // - 16px ツールバー用
      // - 48px 拡張機能の管理画面用
      // - 128px ストア用
      icons: {
        "16": "icons/icon16.png",
        "32": "icons/icon32.png",
        "48": "icons/icon48.png",
        "128": "icons/icon128.png",
      },
      // ── 権限 ───────────────────────────────

      // 今は追加の権限を要求しない。
      // - activeTab: アイコンを押したタブにだけ一時的に権限を与えるもの。
      //   content_scripts で全ページに入れるので不要
      // - storage: 設定の保存を実装するまでは不要。
      //   ストアの審査では「使わない権限を要求しない」ことが求められる
      // ※ content_scripts の matches に <all_urls> を指定していること自体が、
      //   「すべてのサイトのデータの読み取りと変更」という警告の対象になる。
      //   審査ではその理由(全サイトの広告の閉じるボタンを探すため)の説明が必要
      permissions: [],

      // ── 起動のしかた ───────────────────────────

      // ツールバーのアイコン。default_popup を指定しないので、
      // クリックすると background の chrome.action.onClicked が呼ばれる
      action: {
        default_title: `${pkg.displayName}`,
      },

      // アイコンのクリックやショートカットを受け取り、
      // トップのフレームの content script に「起動して」と伝えるだけのスクリプト。
      // MV3 では常駐せず、イベントがあるときだけ起動する Service Worker になる
      // background: {
      //   service_worker: "background.js",
      //   type: "module",
      // },

      // キーボードショートカット。
      // _execute_action は「action のアイコンを押したのと同じ」扱いになる特別な名前。
      // ページ内の KeyboardManager はページにフォーカスがあるときしか反応しないが、
      // こちらはアドレスバーにフォーカスがあっても効く。
      // ほかの拡張と重なると割り当てられないことがあり、
      // ユーザーは chrome://extensions/shortcuts で変更できる
      commands: {
        _execute_action: {
          suggested_key: { default: "Alt+Shift+X" },
          description: "CloseSniperを起動する",
        },
      },

      // ── ページに入れるスクリプト ─────────────────────

      content_scripts: [
        {
          // すべてのページに入れる(http / https / file など)
          matches: ["<all_urls>"],

          // 本体(FrameAgent。トップのフレームでは CloseSniper も)
          js,

          // トップだけでなく、すべての iframe にも入れる。
          // iframe が増えたり消えたりしても、Chrome が自動で入れたり破棄したりする
          all_frames: true,

          // about:blank / srcdoc / blob: / data: の iframe にも入れる
          // (古い match_about_blank の後継。こちらは blob: と data: も対象になる)。
          // 使うときは matches のパス部分が "*" である必要がある(<all_urls> ならそのまま使える)。
          // 同一オリジンの iframe にも FrameAgent が入るので、
          // FrameAgent は自分の <html> に data-cs-agent を付け、
          // 親の walkDocs はその iframe の中を探さないようにする(候補の二重登録を防ぐ)
          match_origin_as_fallback: true,

          // ページのスクリプトより先に実行する。
          // 探索はユーザーが起動したときに行うので、本体だけなら document_idle でも動くが、
          // data-cs-agent の目印は早めに付いていたほうが確実なので document_start にしている。
          // この時点では document.documentElement はあるが body はまだないので、
          // UI をすぐに出す処理は書かないこと
          run_at: "document_start",

          // world を指定しないので ISOLATED(content world)で動く
        },

        // フェーズ6で hook(listener の検出)を足すときは、ここに次のようなエントリーを追加する。
        // {
        //   matches: ["<all_urls>"],
        //   js: ["hook.js"],
        //   all_frames: true,
        //   match_origin_as_fallback: true,
        //   run_at: "document_start", // ページのスクリプトより先に addEventListener を差し替えるため
        //   world: "MAIN",            // ページ側の world で動かさないと差し替えが効かない。CSP の影響も受けない
        // },
      ],
    },
    null,
    2, // 人が読める形に整形する(manifest.json の中身を確認しやすくするため)
  );
};
