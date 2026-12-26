#!/bin/sh
set -eu

docker compose exec -T db mysql -u"${MYSQL_USER:-demo_toko}" -p"${MYSQL_PASSWORD:-demo_toko_password}" "${MYSQL_DATABASE:-demo_toko}" -e \
  "SELECT 'categories' AS table_name, COUNT(*) AS actual_count FROM categories
   UNION ALL SELECT 'products', COUNT(*) FROM products
   UNION ALL SELECT 'customers', COUNT(*) FROM customers
   UNION ALL SELECT 'sales', COUNT(*) FROM sales
   UNION ALL SELECT 'sale_details', COUNT(*) FROM sale_details;"
