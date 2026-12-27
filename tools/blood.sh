#!/usr/bin/env bash
# Keep Blood's content-addressed package mount on a native filesystem, including under WSL.
set -euo pipefail
export NO_COLOR=1
cd "$(dirname "$0")/.."
project=$(pwd)
# The pinned compiler, whichever one is the default on this machine.
version=0.0.24
export PATH="${BLOOD_HOME:-$HOME/.blood}/toolchains/v$version:$HOME/.blood/bin:$PATH"
stage=$(mktemp -d "${TMPDIR:-/tmp}/hold-my-beer.XXXXXXXX")
trap 'rm -rf -- "$stage"' EXIT
cp -R workspace.blood package.lock engine game "$stage/"
mkdir -p "$project/.build"
cd "$stage"
case "$(blood --version)" in
  "blood $version "*) ;;
  *) echo "Install Blood $version (see README)" >&2; exit 1;;
esac
blood pkg fetch
# This copy is thrown away, so its cache stays in it instead of piling up in ~/.cache/blood.
here=(--db .blood)
cmd=${1:-build}
if [ $# -gt 0 ]; then shift; fi
case "$cmd" in
  build|debug)
    flags=()
    if [ "$cmd" = debug ]; then flags+=(--symbols); fi
    blood build game --target wasm32-unknown-unknown --emit cdylib "${here[@]}" "${flags[@]}" "$@" -o tap.wasm
    cp tap.wasm "$project/.build/tap.wasm"
    wc -c tap.wasm ;;
  check|test|lint) blood "$cmd" game "${here[@]}" "$@" ;;
  native) blood build game --emit cdylib "${here[@]}" "$@" -o libtap.so; cp libtap.so "$project/.build/libtap.so" ;;
  *) echo 'Usage: tools/blood.sh [build|debug|check|test|lint|native]' >&2; exit 2;;
esac

