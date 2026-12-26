#!/bin/sh
set -eu

counts="$(docker compose exec -T db mysql -N -u"${MYSQL_USER:-demo_toko}" -p"${MYSQL_PASSWORD:-demo_toko_password}" "${MYSQL_DATABASE:-demo_toko}" -e "SELECT (SELECT COUNT(*) FROM categories),(SELECT COUNT(*) FROM products),(SELECT COUNT(*) FROM customers),(SELECT COUNT(*) FROM sales),(SELECT COUNT(*) FROM sale_details);")"
set -- $counts

if [ "$1" -ne 30 ] || [ "$2" -ne 10 ] || [ "$3" -ne 5 ] || [ "$4" -ne 0 ] || [ "$5" -ne 0 ]; then
  echo "Seeder aman hanya dijalankan sekali dari data awal (aktual: categories=$1 products=$2 customers=$3 sales=$4 sale_details=$5)." >&2
  echo "Jalankan 'make validate' untuk memeriksa dataset yang sudah ada." >&2
  exit 1
fi

docker compose exec -T app php seed_data.php 9990 4995 50000
exec "$(dirname "$0")/validate.sh"
