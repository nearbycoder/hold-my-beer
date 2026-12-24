#!/usr/bin/env bash
# Keep Blood's content-addressed package mount on a native filesystem, including under WSL.
set -euo pipefail
export PATH="$HOME/.blood/bin:$PATH"
export NO_COLOR=1
cd "$(dirname "$0")/.."
project=$(pwd)
stage=$(mktemp -d "${TMPDIR:-/tmp}/hold-my-beer.XXXXXXXX")
trap 'rm -rf -- "$stage"' EXIT
cp -R workspace.blood package.lock engine game "$stage/"
mkdir -p "$project/.build"
cd "$stage"
case "$(blood --version)" in
  "blood 0.0.19 "*) ;;
  *) echo "Install Blood 0.0.19 (see README)" >&2; exit 1;;
esac
blood pkg fetch
cmd=${1:-build}
if [ $# -gt 0 ]; then shift; fi
case "$cmd" in
  build|debug)
    flags=()
    if [ "$cmd" = debug ]; then flags+=(--symbols); fi
    blood build game --target wasm32-unknown-unknown --emit cdylib "${flags[@]}" "$@" -o tap.wasm
    cp tap.wasm "$project/.build/tap.wasm"
    wc -c tap.wasm ;;
  check|test|lint) blood "$cmd" game "$@" ;;
  native) blood build game --emit cdylib "$@" -o libtap.so; cp libtap.so "$project/.build/libtap.so" ;;
  *) echo 'Usage: tools/blood.sh [build|debug|check|test|lint|native]' >&2; exit 2;;
esac

