# forme

GitHub のテンプレートと TypeScript・Go の検査ツールを選んで導入できる CLI です。

## Installation

```sh
npm install -g @milkeclair/forme
forme
```

## Usage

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

`modules.groups` 直下の各ディレクトリをモジュールとし、他のモジュールからはその直下のファイルを参照できます。

`modules.public` は他モジュールからの参照を許可します。TypeScript ではファイル（例 `["src/ui/dialog/Dialog.tsx"]`）、Go ではモジュールからの相対パッケージ（例 `["internal/ui/dialog"]`）を指定します。未使用検査の入口にもする外部向け API は `publicEntries` で指定します。

共通規約と解析器固有の規約は `rules` で `error`、`info`、`off` を指定できます。
TypeScript Compiler は `generated/` 配下と先頭に `// Code generated ... DO NOT EDIT.` がある生成ファイルの手書き向け規約を除外し、未使用のAPI関数は検査します。Biome の対象は別途 `biome.json` で指定します。

`go/golangci-lint` で `bodyclose` の指摘がある場合は、Go 解析器で同じ応答の解放経路を再確認します。解放の委譲を確認できた場合と、応答があれば即座に失敗する異常系テストを区別し、判定できない指摘は残します。
