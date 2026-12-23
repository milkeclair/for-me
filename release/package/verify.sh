#!/usr/bin/env bash
set -euo pipefail

archive="$(pwd)/${1:?配布ファイルを指定してください}"
project="$(mktemp -d)"
trap 'rm -rf "$project"' EXIT

npm install --prefix "$project" --ignore-scripts --offline --no-audit --no-fund "$archive"
biome="$PWD/node_modules/.bin/biome"

cd "$project"
node_modules/.bin/forme why naming/wordCount | grep -F "3単語"
node_modules/.bin/forme add github
test -s .github/pull_request_template.md
test -s .github/ISSUE_TEMPLATE/bug.yml
test -s .github/ISSUE_TEMPLATE/proposal.yml

echo '{"extends":["@milkeclair/forme/biome"]}' > biome.json
echo 'export const answer = 1;' > example.ts
"$biome" lint example.ts

test -s node_modules/@milkeclair/forme/dist/native.json

export XDG_CACHE_HOME="$project/cache"
manifest=node_modules/@milkeclair/forme/dist/native.json
platform=$(node -p 'process.platform+"-"+process.arch')
for tool in policies analyzer; do
  digest=$(jq -er --arg asset "$tool-$platform" '.[$asset]' "$manifest")
  cache="$XDG_CACHE_HOME/forme/$digest"
  mkdir -p "$cache"
  cp "$OLDPWD/dist/assets/$tool-$platform" "$cache/$tool"
  chmod +x "$cache/$tool"
done

go mod init example.com/smoke
printf 'package main\n\nfunc main() {}\n' > main.go
node_modules/.bin/forme add go
digest=$(jq -er --arg asset "golangci-lint-$platform" '.[$asset]' "$manifest")
if command -v golangci-lint >/dev/null; then
  cache="$XDG_CACHE_HOME/forme/$digest"
  mkdir -p "$cache"
  cp "$(command -v golangci-lint)" "$cache/golangci-lint"
fi
node_modules/.bin/forme check go
echo '{}' > "$manifest"
if node_modules/.bin/forme check go > log 2>&1; then
  exit 1
fi
grep -F '実行ファイルの検証情報がありません' log
