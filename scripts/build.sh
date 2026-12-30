#!/usr/bin/env bash
# Checks, tests and builds the whole site into dist/. Run scripts/setup.sh first.
set -euo pipefail
cd "$(dirname "$0")/.."

export BLOOD_TOOLCHAIN=local
mkdir -p target
blood() { .tools/blood/blood --db target/blood-store "$@"; }

blood check --all-errors
blood lint

.tools/tailwindcss -i site/styles.css -o target/styles.css --minify

rm -rf target/public dist
mkdir -p target/public
cp public/profile.png "public/resume for site.pdf" target/public/

blood build site.main -o target/site-build
./target/site-build dist
