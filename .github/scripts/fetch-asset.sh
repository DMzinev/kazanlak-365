#!/usr/bin/env bash
# Downloads an installer exactly as a visitor would (via the public /download
# redirect) and verifies it against the release's SHA256SUMS.txt.
# Usage: fetch-asset.sh <download-path> <output-file>
set -euo pipefail
site="${SITE:-https://kazanlak-365.onrender.com}"
url=$(curl -fsS -o /dev/null -w '%{redirect_url}' "$site$1")
[[ "$url" == https://github.com/*/releases/download/* ]] || { echo "unexpected redirect: $url"; exit 1; }
name=$(basename "$url")
curl -fsSL --retry 3 -o "$2" "$url"
want=$(curl -fsSL --retry 3 "$(dirname "$url")/SHA256SUMS.txt" | awk -v n="$name" '$2==n || $2=="*"n {print $1}')
got=$( (sha256sum "$2" 2>/dev/null || shasum -a 256 "$2") | awk '{print $1}')
[[ -n "$want" && "$want" == "$got" ]] || { echo "checksum mismatch for $name: $got vs '$want'"; exit 1; }
echo "$name -> $2 ($(wc -c < "$2") bytes, sha256 ok)"
