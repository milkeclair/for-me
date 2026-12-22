#!/usr/bin/env bash
set -euo pipefail

lint_version=$(bash release/build/setup.sh --lint-version)
cd dist/assets
{
  grep -F "  golangci-lint-$lint_version-" ../../release/build/toolchains.sha256
  for platform in "$@"; do
    suffix=""
    if [[ $platform == win32-* ]]; then suffix=.exe; fi
    for name in policies analyzer; do
      file="$name-$platform$suffix"
      test -s "$file"
      sha256sum "$file"
    done
    linter="golangci-lint-$platform$suffix"
    digest=$(cat "$linter.sha256")
    [[ $digest =~ ^[a-f0-9]{64}$ ]]
    echo "$digest  $linter"
  done
} > checksums
grep -E "  (analyzer|policies)-" checksums > SHA256SUMS
jq -Rn --arg version "$lint_version" '
  [inputs | split("  ") | {(.[1]): .[0]}] | add + {linterVersion: $version}
' < checksums > ../native.json
