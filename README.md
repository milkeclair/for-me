# forme

GitHub のテンプレートと TypeScript の検査ツールを選んで導入できる CLI です。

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
forme add github typescript
```

| 対象 | 内容 | 個別に選ぶ場合 |
| --- | --- | --- |
| `github` | PR・Issue テンプレート | `github/pr`、`github/issue` |
| `typescript` | Biome と TypeScript Compiler | `typescript/biome`、`typescript/compiler` |

### forme update

`forme update` で導入済みの項目を更新します。`forme update typescript` のように対象を絞れます。
既存のテンプレートを上書きする場合は `forme update github --force` を使います。

### forme check

| コマンド | 動作 |
| --- | --- |
| `forme check` | 選択済みのエンジンで検査 |
| `forme check --write` | Biome で整形と安全な修正を適用して検査 |
| `forme check typescript/biome` | 書式とコーディング規約を検査 |
| `forme check typescript/compiler` | 型、非推奨 API、未使用コード、依存関係などを検査 |

## Configuration

`forme add` は選択したエンジンを `forme.json` に記録します。必要に応じて設定を追加してください。

```json
{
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

## License

[MIT](LICENSE)
