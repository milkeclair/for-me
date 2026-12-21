# for-me

ツールごとに選んで使える Linter と Formatter の設定集です。

## Biome

Biome 2.6.11 と Bun 1.5.0 で検証しています。GitHub から取り込む場合は、利用するコミットを指定します。

```sh
bun add -D --exact @biomejs/biome@2.6.11
bun add -D "@milkeclair/for-me@github:milkeclair/for-me#<commit>"
```

プロジェクトの `biome.json` に次の設定を追加すると、for-me の標準設定とすべての独自ルールが有効になります。ルールを追加したバージョンに更新すると、新しい診断も自動で有効になります。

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

### 一部だけ使う場合

既存の設定に必要な診断だけを追加できます。例えば、関数に関する全ルールと、命名の単語数チェックを組み合わせます。

```json
{
  "extends": [
    "@milkeclair/for-me/biome/functions",
    "@milkeclair/for-me/biome/naming/wordCount"
  ]
}
```

3引数以上の関数だけを検査する場合は `@milkeclair/for-me/biome/functions/parameterObject` を指定します。カテゴリや単独ルールの指定では、for-me の行数制限や整形設定は追加されません。

| カテゴリ | ルール |
| --- | --- |
| `functions` | `parameterObject`, `booleanArgument`, `nesting` |
| `naming` | `wordCount`, `vagueName`, `booleanPrefix` |
| `spacing` | `beforeReturn`, `betweenFunctions`, `aroundControl`, `consecutiveDeclarations` |
| `types` | `assertion`, `inlineObject`, `nestedUtility` |
| `syntax` | `noLet`, `noClass` |
| `exports` | `singleExport`, `noReexport` |
| `units` | `milliseconds` |

## 開発

```sh
bun install --frozen-lockfile
bun run check
```

[MIT](LICENSE)
