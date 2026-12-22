#!/usr/bin/env bash
set -euo pipefail

checksums="$PWD/release/build/toolchains.sha256"
# OS ごとに異なる版が混在したまま公開されるのを防ぐ。
lint_version=$(awk -F- '/  golangci-lint-/ {print $3}' "$checksums" | sort -u)
if [[ ! $lint_version =~ ^[0-9]+[.][0-9]+[.][0-9]+$ ]]; then
  echo "golangci-lint のバージョンを1つに揃えてください。" >&2
  exit 1
fi

if [[ $1 == --lint-version ]]; then
  echo "$lint_version"
  exit 0
fi

lean_version=$(sed 's/.*:v//' policies/lean-toolchain)
case "$1" in
  linux-x64) platform=linux; cpu=amd64 ;;
  linux-arm64) platform=linux; cpu=arm64 ;;
  darwin-x64) platform=darwin; cpu=amd64 ;;
  darwin-arm64) platform=darwin; cpu=arm64 ;;
  win32-x64) platform=windows; cpu=amd64 ;;
  *) exit 1 ;;
esac

cd "$RUNNER_TEMP"
install_tool() {
  local file="$2.$3"
  curl -fsSL --retry 3 "https://github.com/$1/$file" -o "$file"
  local expected
  expected=$(awk -v name="$file" '$2 == name {print $1}' "$checksums")
  test -n "$expected"
  if command -v sha256sum >/dev/null; then
    echo "$expected  $file" | sha256sum -c -
  else
    echo "$expected  $file" | shasum -a 256 -c -
  fi
  if [[ $3 == zip ]]; then
    7z x "$file" > /dev/null
    cygpath -aw "$2$4" >> "$GITHUB_PATH"
  else
    tar -xf "$file"
    echo "$PWD/$2$4" >> "$GITHUB_PATH"
  fi
}

lean="lean-$lean_version-$platform"
lint="golangci-lint-$lint_version-$platform-$cpu"
if [[ $cpu == arm64 ]]; then lean+=_aarch64; fi
lean_ext=tar.zst
lint_ext=tar.gz
if [[ $platform == windows ]]; then
  lean_ext=zip
  lint_ext=zip
fi
install_tool "leanprover/lean4/releases/download/v$lean_version" "$lean" "$lean_ext" /bin
install_tool "golangci/golangci-lint/releases/download/v$lint_version" "$lint" "$lint_ext" ""
