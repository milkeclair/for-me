#!/usr/bin/env bash
set -euo pipefail

archive="$(pwd)/${1:?配布ファイルを指定してください}"
project="$(mktemp -d)"
trap 'rm -rf "$project"' EXIT

npm install --prefix "$project" --ignore-scripts --offline --no-audit --no-fund "$archive"
biome="$PWD/node_modules/.bin/biome"

cd "$project"
node_modules/.bin/forme add github
test -s .github/pull_request_template.md
test -s .github/ISSUE_TEMPLATE/bug.yml
test -s .github/ISSUE_TEMPLATE/proposal.yml

echo '{"extends":["@milkeclair/forme/biome"]}' > biome.json
echo 'export const answer = 1;' > example.ts
"$biome" lint example.ts
