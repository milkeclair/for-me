# forme

GitHub のテンプレートと TypeScript・Go・Lean の検査ツールを選んで導入できる CLI です。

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
| `lean` | Lean 標準リンター | `lean/lake` |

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
| `forme check lean` | Lake で Lean モジュールを検査 |

Lean は既存の Lake プロジェクトで `forme add lean` を実行します。サブディレクトリの場合は `forme.json` に `"lean": { "projects": ["policies"] }` のように指定します。プロジェクト直下を起点としてモジュール名を解決します。

Lean 4.37.1 で確認済みです。`linter.missingDocs` を除く標準リンターを有効にし、警告と `sorry` をエラーとして扱います。`--write` でも Lean ソースは書き換えません。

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

`api` は外部から使える関数を絞る場合だけ指定します。`why` で内部実装への直接参照は許可されません。

`modules/directoryLevel` は、兄弟に機能の集合（`group`）と個別の機能（`unit`）が混在すると報告します。ファイル内の独立した公開宣言も比較対象です。

判定できない場合は `modules.boundaries` の該当ディレクトリに `why` と必要な項目だけを追加します。

- `kind` で `group` または `unit` を指定します。
- `entry` で子を取りまとめる宣言を指定します。例は `["execute"]`、同名なら `["commands.ts#execute"]` です。

操作の公開範囲を検査する `modules/abstractionLevel` は `modules/operationBoundary` に改名しました。
