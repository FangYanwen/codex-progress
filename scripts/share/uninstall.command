#!/bin/bash
set -u
unset CDPATH
dir="$(cd -P -- "$(dirname "$0")" && pwd)" || exit 1
export PATH="$PATH:/opt/homebrew/bin:/usr/local/bin:$HOME/.volta/bin:$HOME/.local/bin:$HOME/.npm-global/bin"
if ! command -v node >/dev/null 2>&1; then
  printf '%s\n' '请先安装 Node.js 22.13 或更高版本。详见 README.txt。'
  exit 1
fi
exec node "$dir/setup.cjs" confirm-remove
