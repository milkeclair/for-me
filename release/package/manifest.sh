#!/usr/bin/env bash
set -euo pipefail

cd dist/assets
{
  grep '  golangci-lint-' ../../release/build/toolchains.sha256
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
jq -Rn '[inputs | split("  ") | {(.[1]): .[0]}] | add' < checksums > ../native.json
