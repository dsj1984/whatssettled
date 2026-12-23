#!/usr/bin/env bash
# Downloads a pinned linter binary, checks its SHA-256 and puts it on PATH for
# later steps. Linux x64 only: these tools run on GitHub-hosted runners.
#
# To bump a tool, change its version and checksum together.
set -euo pipefail

case "${1:-}" in
  actionlint)
    url=https://github.com/rhysd/actionlint/releases/download/v1.7.12/actionlint_1.7.12_linux_amd64.tar.gz
    sha256=8aca8db96f1b94770f1b0d72b6dddcb1ebb8123cb3712530b08cc387b349a3d8
    ;;
  gitleaks)
    url=https://github.com/gitleaks/gitleaks/releases/download/v8.30.1/gitleaks_8.30.1_linux_x64.tar.gz
    sha256=551f6fc83ea457d62a0d98237cbad105af8d557003051f41f3e7ca7b3f2470eb
    ;;
  zizmor)
    url=https://github.com/zizmorcore/zizmor/releases/download/v1.30.0/zizmor-x86_64-unknown-linux-gnu.tar.gz
    sha256=ec8c95cd800845abb9bbc5f377ec7c57d2eb8e2386a00a201d3a74ee4092e5ed
    ;;
  *)
    echo "usage: install-tool.sh actionlint|gitleaks|zizmor" >&2
    exit 2
    ;;
esac

bin="${RUNNER_TEMP:?}/bin"
archive="${RUNNER_TEMP}/$1.tar.gz"
mkdir -p "$bin"
curl -fsSL --retry 3 --retry-all-errors --max-time 300 "$url" -o "$archive"
echo "${sha256}  ${archive}" | sha256sum --check --quiet
tar -xzf "$archive" -C "$bin" "$1"
echo "$bin" >> "${GITHUB_PATH:?}"
