# forme

GitHub のテンプレートと TypeScript の検査ツールを、リポジトリごとに選んで導入する Node.js 用 CLI です。

## セットアップ

```sh
npm install -g @milkeclair/forme
forme
```

一度だけ使う場合は `npx @milkeclair/forme` で起動できます。

↑↓ で移動し、Space でカテゴリまたは項目を切り替えます。初期状態では PR・Issue テンプレートが選択済みです。親項目でまとめて選択でき、一部だけ選んだ親は ◐ で表示されます。Enter で即時適用、Esc で中止します。

| コマンド | 動作 |
| --- | --- |
| `forme add github` | PR と Issue のテンプレートを配置 |
| `forme add github/pr` | PR テンプレートのみ配置 |
| `forme add github/issue` | 不具合報告と改善提案の Issue フォームを配置 |
| `forme add typescript` | Biome と Compiler をまとめて導入 |
| `forme add typescript/biome` | Biome と共有設定を導入 |
| `forme add typescript/compiler` | TypeScript の型検査、非推奨 API、未使用コードの検査を導入 |
| `forme add github/pr typescript/biome` | PR テンプレートと Biome を導入 |
| `forme update typescript` | 導入済みのエンジンと forme を更新 |
| `forme update typescript/biome` | Biome と forme を更新 |
| `forme update github --force` | 既存のテンプレートを現在の CLI 同梱版で置き換え |

既存のテンプレートは保持します。`--force` は編集内容も置き換えるため、上書きしたい場合にだけ指定してください。`add` は不足分も作成し、`update` は導入済みのものだけを扱います。対象を省略した `forme update` は両カテゴリを対象にします。

`forme add biome` は `forme add typescript/biome` の別名として使えます。

検査ツールの導入時はカレントディレクトリのロックファイルから npm、Bun、pnpm、Yarn を判定します。ロックファイルがなければ npm を使います。通常の JSON は既存設定を残して `extends` に追記し、タブで整形します。コメントや末尾カンマがある場合はファイルを保持し、手動で追記する内容を表示します。

## Biome

```sh
npm install -D @biomejs/biome@2.6.11 @milkeclair/forme
```

プロジェクトの `biome.json` に次の設定を追加すると、forme の標準設定とすべての独自ルールが有効になります。ルールを追加したバージョンに更新すると、新しい診断も自動で有効になります。

```json
{
  "extends": ["@milkeclair/forme/biome"]
}
```

```sh
npx biome check --error-on-warnings .
npx biome check --write --error-on-warnings .
```

標準設定では、Biome 2.6.11 の推奨ルールのうち既定で警告になるものは原則エラーにします。CSS の詳細度順（noDescendingSpecificity）、!important（noImportantStyles）、innerText（useDomNodeTextContent）は用途に応じて使えるよう info にします。`@deprecated` の付いた宣言の import もエラーにします。プロジェクト固有のルールや今後の更新で追加される警告も CI で失敗扱いにするには、`--error-on-warnings` を指定します。

整形には Biome の標準設定を使います。Lint ではファイルを200行、関数を空行を除く50行までに制限します。独自ルールでは命名、空行、関数の引数、型、値の export、タイマーの単位を検査します。自動修正できない診断は手動で直してください。

対象ファイルや生成物の除外には利用側の `files.includes` を使います。固有のルールは `plugins` や `overrides` に追加できます。

### 一部だけ使う場合

既存の設定に必要な診断だけを追加できます。例えば、関数に関する全ルールと、命名の単語数チェックを組み合わせます。

```json
{
  "extends": [
    "@milkeclair/forme/biome/functions",
    "@milkeclair/forme/biome/naming/wordCount"
  ]
}
```

3引数以上の関数だけを検査する場合は `@milkeclair/forme/biome/functions/parameterObject` を指定します。カテゴリや単独ルールの指定では、forme の行数制限や整形設定は追加されません。

| カテゴリ | ルール |
| --- | --- |
| `functions` | `parameterObject`, `booleanArgument`, `nesting` |
| `naming` | `wordCount`, `vagueName`, `booleanPrefix` |
| `spacing` | `beforeReturn`, `betweenFunctions`, `aroundControl`, `consecutiveDeclarations` |
| `types` | `assertion`, `inlineObject`, `nestedUtility` |
| `syntax` | `noLet`, `noClass`, `noDynamicImport` |
| `exports` | `singleExport`, `noReexport` |
| `units` | `milliseconds` |

## 開発

```sh
bun install --frozen-lockfile
bun run check
```

[MIT](LICENSE)

## forme check

`add` は選んだエンジンを `forme.json` の `typescript.engines` に追記します。例えば Biome だけを選ぶと次の設定になり、tsconfig.json があっても Compiler は実行しません。

```json
{ "typescript": { "engines": ["biome"] } }
```

| コマンド | 検査対象 |
| --- | --- |
| `forme check` | 選択済みの全エンジン |
| `forme check typescript` | TypeScript の選択済みエンジン |
| `forme check typescript/biome` | Biome のみ |
| `forme check typescript/compiler` | Compiler のみ |

`--write` は Biome の整形と安全な修正だけに適用されます。エラーと警告は終了コード1、情報のみなら0です。

`forme.json` では変更したい独自ルールの重大度だけを `error`、`info`、`off` で指定できます。省略時はルール自身の重大度を使います。Biome の標準ルールや整形設定は引き続き `biome.json` で管理します。

```json
{
  "typescript": {
    "rules": {
      "functions": { "parameterObject": "info" }
    }
  }
}
```

独自ルールの重大度は forme が Biome の結果を集計する際に反映します。直接 biome を実行すると各ルールの既定値が使われます。

### TypeScript

`forme add typescript` で Biome と TypeScript を導入します。プロジェクトの TypeScript 7.1.2 の `typescript/sync` を利用します。Node.js は 22.13 以降を推奨します。

Compiler を選択した場合は既存の `tsconfig.json` を使い、型検査と `deprecated/api` を同じプログラムで実行します。`engines` が未指定の場合は Biome を実行し、tsconfig.json があるか別のプロジェクトファイルを指定していれば Compiler も実行します。別の設定を使う場合は `typescript.project` にファイルを指定してください。非推奨の判定には、プロジェクトやライブラリの型定義にある `@deprecated` を使用します。

### 未使用ファイルと export

`typescript.entries` にソースの入口を追加できます。パスは実行ディレクトリ基準で、glob にも対応します。

```json
{
  "typescript": {
    "entries": ["src/main.ts", "src/features/*/content.tsx"]
  }
}
```

package.json の main、exports、bin が指すソースも入口です。出力先しか指定されていない場合は entries にビルド前のパスを指定してください。入口を特定できない場合は設定を求めて停止します。生成コードは検査の前に作成してください。

- `unused/files` は本番から到達できないファイル、`unused/exports` は参照のない公開名を検出します。公開入口の export は対象外です。
- test・tests・__tests__ ディレクトリと *.test.*、*.spec.* はテストの入口です。テストでしか使わない本番コードを区別します。
- 型エラーがある間は依存解析を保留します。対象は単一の TypeScript プログラム内の JS・TS ソースです。宣言ファイルと node_modules は未使用判定から除きます。
- 静的な import・再export を参照とみなします。名前空間の取り込みや export * は利用候補をすべて残します。実行時に組み立てるパスや独自ローダーは entries で補ってください。未使用コードは自動削除しません。

### 未使用パッケージ

`unused/dependencies` は package.json の dependencies と devDependencies を対象にします。本番・テストの import、TypeScript の types、Biome の共有設定、package scripts 内のインストール済みコマンドを参照します。forme と検査に使う Biome・TypeScript は使用中とみなします。シェルスクリプト経由の起動や他ツールの設定だけで利用する依存は未使用と報告される場合があります。
