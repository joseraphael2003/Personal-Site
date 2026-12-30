#!/usr/bin/env bash
# Packages dist/ as Vercel Build Output, for `vercel deploy --prebuilt`.
set -euo pipefail
cd "$(dirname "$0")/.."

test -s dist/index.html || { echo "vercel-output: run scripts/build.sh first" >&2; exit 1; }

out=.vercel/output
rm -rf "$out"
mkdir -p "$out"
cp -r dist "$out/static"

cat > "$out/config.json" <<'JSON'
{
  "version": 3,
  "overrides": {
    "projects/index.html": { "path": "projects", "contentType": "text/html; charset=utf-8" }
  },
  "routes": [
    {
      "src": "/.*",
      "headers": {
        "X-Content-Type-Options": "nosniff",
        "Referrer-Policy": "strict-origin-when-cross-origin"
      },
      "continue": true
    },
    {
      "src": "/assets/[^/]+\\.[0-9a-f]{12}\\.[a-z0-9]+",
      "headers": { "Cache-Control": "public, max-age=31536000, immutable" },
      "continue": true
    },
    { "handle": "filesystem" },
    { "src": "/.*", "status": 404, "dest": "/404.html" }
  ]
}
JSON
