#!/usr/bin/env bash
# Checks, tests and builds the whole site into dist/. Run scripts/setup.sh first.
set -euo pipefail
cd "$(dirname "$0")/.."

export BLOOD_TOOLCHAIN=local
mkdir -p target
blood() { .tools/blood/blood --db target/blood-store "$@"; }

blood check --all-errors
blood lint
blood test --engine native site islands

# Contribution data: live when the API answers with a complete year, else the committed snapshot.
fetch_tmp=$(mktemp)
normalized_tmp=$(mktemp)
trap 'rm -f "$fetch_tmp" "$normalized_tmp"' EXIT
contributions_url=${CONTRIBUTIONS_URL:-https://github-contributions-api.jogruber.de/v4/joseraphael2003?y=last}
if curl --fail --silent --show-error --max-time 10 "$contributions_url" -o "$fetch_tmp" &&
   jq -e '
     def total_value:
       if (.total | type) == "number" then .total
       elif (.total | type) == "object" then
         (if (.total.lastYear | type) == "number" then .total.lastYear
          else ([.total[]][0] | if type == "number" then . elif type == "string" then (try tonumber catch 0) else 0 end)
          end)
       else 0
       end;
     def valid_day:
       (.date | type) == "string" and
       (.date | test("^[0-9]{4}-[0-9]{2}-[0-9]{2}$")) and
       (try (.date | strptime("%Y-%m-%d") | mktime | strftime("%Y-%m-%d")) catch "") == .date and
       (.count | type) == "number" and (.count | isfinite) and
       (.level | type) == "number" and (.level | isfinite);
     if (.contributions | type) != "array" or (.contributions | length) < 364 then error("not enough contributions")
     elif ([.contributions[] | valid_day] | all) | not then error("invalid contribution day")
     else {
       total: total_value,
       contributions: [.contributions[] | {date, count, level}]
     }
     end
   ' "$fetch_tmp" 2>/dev/null > "$normalized_tmp" &&
   mv "$normalized_tmp" target/contributions.json; then
  :
else
  echo "build: contribution API unavailable or invalid; using data/contributions.json snapshot" >&2
  cp data/contributions.json target/contributions.json
fi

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
