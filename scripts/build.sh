#!/usr/bin/env bash
# Checks, tests and builds the whole site into dist/. Run scripts/setup.sh first.
set -euo pipefail
cd "$(dirname "$0")/.."

export BLOOD_TOOLCHAIN=local
mkdir -p target
blood() { .tools/blood/blood --db target/blood-store "$@"; }

blood check --all-errors
blood lint
blood test --engine native site

# web_build silently ships a page without its runtime when these are missing.
for f in blood-boot blood-net blood-tap; do
  test -s ".blood-web/js/$f.min.js" || { echo "build: missing .blood-web/js/$f.min.js" >&2; exit 1; }
done

.tools/tailwindcss -i site/styles.css -o target/styles.css --minify

rm -rf target/public dist
mkdir -p target/public
cp public/favicon.ico public/profile.png "public/resume for site.pdf" target/public/

cp -r public/aura public/fonts public/img target/public/
mkdir target/public/trial && cp media/originals/projects/mubrew/* target/public/trial/

blood build islands.wasm.bw_call -o target/islands.wasm \
  --emit cdylib --target wasm32-unknown-unknown --opt z --lto full
blood build site.main -o target/site-build
./target/site-build dist
