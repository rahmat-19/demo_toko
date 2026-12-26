#!/bin/sh
set -eu

base_url="${BASE_URL:-http://localhost:8080}"
for path in \
  '/index.php?api=health' \
  '/index.php?page=dashboard' \
  '/index.php?page=products' \
  '/index.php?page=products&q=Produk%20Demo%201' \
  '/index.php?page=customers' \
  '/index.php?page=sales' \
  '/index.php?page=reports'
do
  code="$(curl -sS -o /dev/null -w '%{http_code}' "$base_url$path")"
  printf '%s %s\n' "$code" "$path"
  [ "$code" = "200" ]
done
