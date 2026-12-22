#!/usr/bin/env bash
set -euo pipefail

platform=${1:?}
test "$(node -p 'process.platform+"-"+process.arch')" = "$platform"
suffix=""
if [[ $platform == win32-* ]]; then suffix=.exe; fi

mkdir -p dist/assets
for name in policies analyzer; do
  cp "dist/$name$suffix" "dist/assets/$name-$platform$suffix"
done
binary="dist/assets/policies-$platform$suffix"
if [[ $platform == linux-* ]]; then
  dependencies=$(readelf -d "$binary")
  if grep -Ei 'NEEDED.*(lean|lake)' <<< "$dependencies"; then
    echo "Lean の共有ライブラリが必要な実行ファイルは配布できません。" >&2
    exit 1
  fi
fi
echo '[]' | PATH=/usr/bin:/bin "$binary" | tr -d '\r' | grep -Fx '[]'

# 上流から取得する linter は展開後のハッシュだけを npm に収録する。
node -e '
  const bytes = require("fs").readFileSync(process.argv[1])
  console.log(require("crypto").createHash("sha256").update(bytes).digest("hex"))
' "$(command -v "golangci-lint$suffix")" > "dist/assets/golangci-lint-$platform$suffix.sha256"
