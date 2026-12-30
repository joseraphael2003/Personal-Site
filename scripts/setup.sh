#!/usr/bin/env bash
# Installs the pinned toolchain into .tools/ and blood-web into .blood-web/. Safe to re-run.
set -euo pipefail
cd "$(dirname "$0")/.."

BLOOD_VERSION=0.0.26
BLOOD_SHA256="${BLOOD_SHA256:-48d8559540831112ae35d5699db990eec5176566eee8e3ac29505fd34e62c1e6}"
BLOOD_WEB_REV=84b98590412bd3a321cf437b4eb7f6838eec04ff
TAILWIND_VERSION=4.3.5
TAILWIND_SHA256="${TAILWIND_SHA256:-e47695cee3f0d90623a91f3939b08bdee610eb5ad99340adff9d4145b284d6cc}"

for tool in clang wasm-ld curl git jq; do
  command -v "$tool" >/dev/null || { echo "setup: missing required tool '$tool'" >&2; exit 1; }
done

mkdir -p .tools
tmp="$(mktemp -d .tools/setup.XXXXXX)"
trap 'rm -rf "$tmp"' EXIT

fetch() { # url sha256 output
  curl -fsSL --proto '=https' --tlsv1.2 --retry 3 -o "$3" "$1"
  printf '%s  %s\n' "$2" "$3" | sha256sum -c - >/dev/null || {
    echo "setup: checksum mismatch for $1" >&2
    return 1
  }
}

# Install directories carry the version, so a pin change triggers a fresh download.
blood_dir=".tools/blood-$BLOOD_VERSION"
if [ ! -x "$blood_dir/blood" ]; then
  fetch "https://github.com/anomalyco/blood/releases/download/v$BLOOD_VERSION/blood-$BLOOD_VERSION-linux-x86_64.tar.gz" \
    "$BLOOD_SHA256" "$tmp/blood.tar.gz"
  mkdir "$tmp/blood"
  tar -xzf "$tmp/blood.tar.gz" -C "$tmp/blood"
  test -x "$tmp/blood/blood"
  test -s "$tmp/blood/std-store/sysroot.k2"
  rm -rf "$blood_dir"
  mv "$tmp/blood" "$blood_dir"
fi

tailwind=".tools/tailwindcss-$TAILWIND_VERSION"
if [ ! -x "$tailwind" ]; then
  fetch "https://github.com/tailwindlabs/tailwindcss/releases/download/v$TAILWIND_VERSION/tailwindcss-linux-x64" \
    "$TAILWIND_SHA256" "$tmp/tailwindcss"
  chmod +x "$tmp/tailwindcss"
  mv "$tmp/tailwindcss" "$tailwind"
fi

ln -sfn "blood-$BLOOD_VERSION" .tools/blood
ln -sfn "tailwindcss-$TAILWIND_VERSION" .tools/tailwindcss

if [ "$(git -C .blood-web rev-parse --verify -q HEAD 2>/dev/null || true)" != "$BLOOD_WEB_REV" ] || [ ! -d .blood-web/.git ]; then
  git init -q "$tmp/blood-web"
  git -C "$tmp/blood-web" fetch -q --depth 1 https://github.com/anomalyco/blood-web.git "$BLOOD_WEB_REV"
  git -C "$tmp/blood-web" checkout -q --detach FETCH_HEAD
  rm -rf .blood-web
  mv "$tmp/blood-web" .blood-web
fi

.tools/blood/blood --version
