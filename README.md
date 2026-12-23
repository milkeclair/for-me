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
| `forme check --json` | 通常と同じ終了コードで、全言語の診断を標準出力に1つのJSONとして出力 |
| `forme check --write` | 整形と自動修正を適用して再検査 |
| `forme check typescript/biome` | 書式とコーディング規約を検査 |
| `forme check typescript/compiler` | 型、非推奨 API、未使用コード、依存関係などを検査 |
| `forme check go/golangci-lint` | Go の静的検査と整形チェック |
| `forme check go/analyzer` | 型、到達可能性、依存関係、共通規約を検査 |

### forme why

`forme check` は規約ごとに最初の指摘で採用理由を表示します。`forme why naming/wordCount` または `forme why wordCount` で、プロジェクトの外でも同じ理由を確認できます。

`--json` では各診断の `why` が規約の理由、`boundaries[].intent.why` がそのプロジェクトで分離した理由です。コンパイラ固有のエラーなど、規約に対応しない診断の `why` は `null` です。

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

共通規約と解析器固有の規約は `rules` で `error`、`info`、`off` を指定できます。

### モジュール境界

`forme check --json` の `diagnostics` に診断、`boundaries` に公開関数の宣言位置・利用位置・判定根拠と設定された設計意図が入ります。TypeScript Compiler と Go 解析器が、テストや生成物を除く本番の参照を調べます。

兄弟間の参照は、既存の公開指定や引数で選択する操作から判断します。分離の根拠が不足した場合は配置を見直し、独立させる理由がある場合だけ各言語の `modules.boundaries` に記録します。

```json
{
  "typescript": {
    "modules": {
      "boundaries": {
        "src/format": {
          "why": "画面表示とCSV出力で金額の丸め方を統一するため",
          "api": ["formatPrice"]
        }
      }
    }
  }
}
```

`api` は外部から使える関数を絞る場合だけ指定します。`why` で内部実装への直接参照は許可されません。Go のキーは単一プロジェクトでは go.mod、複数の場合は forme.json のディレクトリを起点にします。
