#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."

command -v magick >/dev/null || { echo 'images: ImageMagick magick is required' >&2; exit 1; }
rm -rf public/img
mkdir -p public/img/thumb public/img/full

declare -A destinations=()
while IFS= read -r -d '' source; do
  rel="${source#media/originals/}"
  stem="${rel%.*}"
  thumb="public/img/thumb/$stem.webp"
  full="public/img/full/$stem.webp"
  for output in "$thumb" "$full"; do
    if [[ -n "${destinations[$output]:-}" ]]; then
      printf 'images: output collision: %s and %s -> %s\n' "${destinations[$output]}" "$rel" "$output" >&2
      exit 1
    fi
    destinations[$output]="$rel"
  done
  mkdir -p "$(dirname "$thumb")" "$(dirname "$full")"
  magick "$source" -auto-orient -strip -resize '352x>' -quality 80 "$thumb"
  magick "$source" -auto-orient -strip -resize '1600x1600>' -quality 80 "$full"
  # Retain q80 unless this particular full image exceeds the committed-size cap.
  quality=80
  while (( $(stat -c %s "$full") > 358400 )); do
    quality=$((quality - 5))
    if (( quality < 40 )); then
      echo "images: cannot bring $full under 350 KB without quality below 40" >&2
      exit 1
    fi
    magick "$source" -auto-orient -strip -resize '1600x1600>' -quality "$quality" "$full"
  done
  if (( quality < 80 )); then printf 'Reduced full-image quality: %s q%s\n' "$rel" "$quality"; fi
done < <(find media/originals -type f -print0 | sort -z)

magick public/profile.png -auto-orient -strip -resize '128x>' -quality 80 public/img/profile-128.webp
magick public/profile.png -auto-orient -strip -resize '680x>' -quality 80 public/img/profile-680.webp
