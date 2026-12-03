#!/usr/bin/env bash
# Builds public/playtest/ from a checkout of Web Dashers (https://github.com/web-dashers/web-dashers.github.io).
# Usage: scripts/build-playtest.sh /path/to/web-dashers.github.io
# Copies only the game engine + the assets the playtest really loads (scripts/playtest/files.txt).
set -euo pipefail
SRC="${1:?usage: build-playtest.sh <web-dashers checkout>}"
HERE="$(cd "$(dirname "$0")" && pwd)"
OUT="$HERE/../public/playtest"
rm -rf "$OUT"; mkdir -p "$OUT"
while IFS= read -r f; do
	[ -z "$f" ] && continue
	mkdir -p "$OUT/$(dirname "$f")"
	cp "$SRC/$f" "$OUT/$f"
done < "$HERE/playtest/files.txt"
cp "$HERE/playtest/playtest.html" "$HERE/playtest/playtest.js" "$OUT/"
echo "playtest built: $(du -sh "$OUT" | cut -f1)"
