# for-me

ツールごとに選んで使える Linter と Formatter の設定集です。

## Biome

Biome 2.6.11 と Bun 1.5.0 で検証しています。GitHub から取り込む場合は、利用するコミットを指定します。

```sh
bun add -D --exact @biomejs/biome@2.6.11
bun add -D "@milkeclair/for-me@github:milkeclair/for-me#<commit>"
```

プロジェクトの `biome.json` に共有設定を追加します。

```json
{
  "extends": ["@milkeclair/for-me/biome"]
}
```

```sh
bun run biome check .
bun run biome check --write .
```

整形には Biome の標準設定を使います。Lint ではファイルを200行、関数を空行を除く50行までに制限します。独自ルールでは命名、空行、関数の引数、型、値の export、タイマーの単位を検査します。自動修正できない診断は手動で直してください。

対象ファイルや生成物の除外には利用側の `files.includes` を使います。固有のルールは `plugins` や `overrides` に追加できます。

## 開発

```sh
bun install --frozen-lockfile
bun run check
```

[MIT](LICENSE)
