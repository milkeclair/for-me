# forme

GitHub のテンプレートと TypeScript・Go の検査ツールを選んで導入できる CLI です。

## Installation

```sh
npm install -g @milkeclair/forme
forme
```

一度だけ使う場合は `npx @milkeclair/forme` で起動できます。

## Usage

`forme` で対話形式のセットアップを開始します。初期状態では GitHub のテンプレートがすべて選択されています。
↑↓ で移動し、Space で選択、Enter で適用、Esc で中止します。

### forme add

```sh
forme add github typescript go
```

| 対象 | 内容 | 個別に選ぶ場合 |
| --- | --- | --- |
| `github` | PR・Issue テンプレート | `github/pr`、`github/issue` |
| `typescript` | Biome と TypeScript Compiler | `typescript/biome`、`typescript/compiler` |
| `go` | golangci-lint と Go 解析器 | `go/golangci-lint`、`go/analyzer` |

### forme update

`forme update` で導入済みの項目を更新します。`forme update typescript` のように対象を絞れます。
既存のテンプレートを上書きする場合は `forme update github --force` を使います。

### forme check

| コマンド | 動作 |
| --- | --- |
| `forme check` | 選択済みのエンジンで検査 |
| `forme check --write` | 整形と自動修正を適用して再検査 |
| `forme check typescript/biome` | 書式とコーディング規約を検査 |
| `forme check typescript/compiler` | 型、非推奨 API、未使用コード、依存関係などを検査 |
| `forme check go/golangci-lint` | Go の静的検査と整形チェック |
| `forme check go/analyzer` | 型、到達可能性、依存関係、共通規約を検査 |

共通規約は TypeScript Compiler と Go 解析器で適用します。Biome 単独で使っていた引数・真偽値・命名・空行の6規約は `forme add typescript/compiler` で有効になります。

Go の検査には Go が必要です。初回の検査時に必要な実行ファイルを curl で取得し、SHA-256 を照合してキャッシュします。アーカイブの展開には tar を使います。

## Configuration

`forme add` は選択したエンジンを `forme.json` に記録します。必要に応じて設定を追加してください。

```json
{
  "go": {
    "projects": ["server"],
    "publicEntries": ["api"],
    "rules": { "naming": { "wordCount": "error" } }
  },
  "typescript": {
    "engines": ["biome", "compiler"],
    "entries": ["src/main.ts"],
    "publicEntries": ["src/library.ts"],
    "testEntries": ["tests/setup.ts"],
    "modules": { "groups": ["src/features", "src/ui"] }
  }
}
```

`entries` は実行入口、`publicEntries` は外部向け API、`testEntries` は独自のテスト入口です。
`modules.groups` 直下の各ディレクトリをモジュールとし、他のモジュールからはその直下のファイルを参照できます。

Go の `projects` は go.mod のあるディレクトリです。既定は現在のディレクトリです。ライブラリでは各モジュールからの相対パスで `publicEntries` を指定してください。`go mod tidy -diff` は変更が必要な場合に差分を表示します。

共通規約と解析器固有の規約は `rules` で `error`、`info`、`off` を指定できます。`modules.groups` を省略すると、参照元と参照先の共通の親から見て2階層以上深い参照先を内部実装として扱います。

## License

[MIT](LICENSE)
