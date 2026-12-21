# リリース

## 初回の準備

1. npm の `@milkeclair` スコープへの公開権限と 2 要素認証を確認します。GitHub では Settings → General → Releases の Immutable releases を有効にしておきます。
2. 初回だけ、公開する main のクリーンなチェックアウトで次の手順を実行します。最後のコマンドで npm に **0.1.0 が公開されます**。

```sh
set -e
bun install --frozen-lockfile
bun run check
archive=$(npm pack --ignore-scripts --silent)
bash release/verify.sh "$archive"
npm publish "./$archive" --access public --ignore-scripts
```

3. npm の `@milkeclair/forme` → Settings → Trusted Publisher で GitHub Actions を選び、次の値を登録します。

| 項目                 | 値                   |
| -------------------- | -------------------- |
| Organization or user | `milkeclair`         |
| Repository           | `forme`              |
| Workflow filename    | `release.yml`        |
| Environment          | 空欄                 |
| Allowed actions      | `npm publish` を許可 |

以後は GitHub ホストランナーの OIDC で認証します。設定の詳細は [npm Trusted Publishing](https://docs.npmjs.com/trusted-publishers/) を参照してください。

## 通常の公開

Actions → Release → Run workflow で `main` を選びます。実行すると検証後にそのまま公開されます。

| bump   | npm の latest が 1.2.3 の場合                         |
| ------ | ----------------------------------------------------- |
| patch  | 1.2.4                                                 |
| minor  | 1.3.0                                                 |
| major  | 2.0.0                                                 |
| custom | custom 欄に 1.5.0 など、latest より大きな安定版を指定 |

バージョンの変更はランナー内に限定します。タグは実行元のコミットを指すため、ソース内の package.json と配布版の番号は異なることがあります。

テスト後に生成した .tgz を一時プロジェクトで検証し、同じファイルを npm と GitHub Release に順に公開します。GitHub では公開後に [Immutable Releases](https://docs.github.com/en/code-security/concepts/supply-chain-security/immutable-releases) が適用されたことを確認します。

## 途中で失敗した場合

再実行による意図しない採番を避けるため、Re-run jobs では公開処理をスキップします。

- npm 公開前に停止した場合は、原因を解消して Run workflow から新規実行します。
- npm の応答が不明な場合は `npm view @milkeclair/forme@<version> version dist.integrity` で登録状況を確認します。確認がつくまで再実行を保留します。
- npm のみ成功した場合は、空のディレクトリで `npm pack @milkeclair/forme@<version> --ignore-scripts` を実行し、登録済みの配布物を取得します。実行元 SHA とタグ・下書きの有無を確認し、同じ SHA を対象に同じバージョンの GitHub Release だけを完成させます。
- GitHub 公開後の確認で失敗した場合は、対象リリースの状態とリポジトリ設定を確認します。Immutable Releases の有効化は過去の公開に遡って適用されません。
