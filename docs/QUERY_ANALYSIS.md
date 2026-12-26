# Analisis Query

Prosedur menggunakan MySQL 8.0.46 pada stack `compose.yaml`. Tiga SELECT bersama pada baris 13 diperiksa satu kali sebagai bentuk SQL yang sama. Produk dan pencarian memakai parameter baseline yang berbeda. Setiap SELECT dijalankan melalui EXPLAIN tradisional dan EXPLAIN ANALYZE. Pengukuran waktu SELECT biasa memakai selisih timestamp server `NOW(6)` sebelum dan setelah SELECT, satu pemanasan dan lima sampel berurutan dalam koneksi yang sama. Buffer InnoDB mengikuti kondisi hidup setelah baseline dan tidak di-flush. Waktu mencakup eksekusi dan penanganan hasil di server serta overhead statement pembatas. Waktu EXPLAIN ANALYZE berinstrumen dicatat terpisah.

| Fitur | Query / tabel | Type | Possible keys | Key | Est. rows | Filtered | Extra | Median ms per query | Temuan |
|---|---|---|---|---|---:|---:|---|---:|---|
| Semua GET HTML | `categories` / categories | ALL | NULL | NULL | 15 | 100.00% | Using filesort | 0.165 | Sortir 30 kategori. Dipakai formulir produk. |
| Semua GET HTML | `product_options` / products | index | NULL | idx_product_name | 500 | 33.33% | Using where | 0.630 | Opsi stok positif untuk form transaksi. Dieksekusi pada semua GET HTML. |
| Semua GET HTML | `customer_options` / customers | index | NULL | idx_customer_name | 500 | 100.00% | Using index | 0.411 | Opsi pelanggan khusus formulir transaksi. Dieksekusi pada semua GET HTML. |
| Dashboard | `count_products` / products | index | NULL | idx_product_category | 9792 | 100.00% | Using index | 0.934 | Hitungan tabel InnoDB untuk kartu dashboard. |
| Dashboard | `count_customers` / customers | index | NULL | customer_code | 5047 | 100.00% | Using index | 0.561 | Hitungan tabel InnoDB untuk kartu dashboard. |
| Dashboard | `count_sales` / sales | index | NULL | idx_sales_created | 48827 | 100.00% | Using index | 3.865 | Hitungan tabel InnoDB untuk kartu dashboard. |
| Dashboard | `sum_sales` / sales | ALL | NULL | NULL | 48827 | 33.33% | Using where | 8.706 | Scan 50.000 penjualan. Semua baris berstatus Selesai. |
| Dashboard | `recent_sales` / s | index | NULL | PRIMARY | 10 | 100.00% | Backward index scan | 0.209 | Akses urutan ID dan lookup pelanggan melalui primary key. |
| Dashboard | `recent_sales` / c | eq_ref | PRIMARY | PRIMARY | 1 | 100.00% | NULL | 0.209 | Akses urutan ID dan lookup pelanggan melalui primary key. |
| Produk | `product_list` / p | index | NULL | PRIMARY | 200 | 20.99% | Using where; Backward index scan | 0.504 | Pola %% meloloskan produk. Limit 200 membatasi hasil. |
| Produk | `product_list` / c | eq_ref | PRIMARY | PRIMARY | 1 | 100.00% | NULL | 0.504 | Pola %% meloloskan produk. Limit 200 membatasi hasil. |
| Pencarian | `product_search` / p | index | NULL | PRIMARY | 200 | 20.99% | Using where; Backward index scan | 4.314 | Wildcard awal. Primary index dipindai 10.000 baris untuk satu hasil. |
| Pencarian | `product_search` / c | eq_ref | PRIMARY | PRIMARY | 1 | 100.00% | NULL | 4.314 | Wildcard awal. Primary index dipindai 10.000 baris untuk satu hasil. |
| Transaksi | `sales_list` / s | index | NULL | PRIMARY | 200 | 100.00% | Backward index scan | 0.504 | Limit 200 dan lookup pelanggan dalam satu JOIN. |
| Transaksi | `sales_list` / c | eq_ref | PRIMARY | PRIMARY | 1 | 100.00% | NULL | 0.504 | Limit 200 dan lookup pelanggan dalam satu JOIN. |
| Laporan | `daily_sales` / sales | ALL | idx_sales_created | NULL | 48827 | 33.33% | Using where; Using temporary; Using filesort | 19.456 | Scan 50.000 baris, agregasi tanggal, temporary table dan filesort. |
| Laporan | `top_products` / p | index | PRIMARY,idx_product_name | idx_product_name | 9792 | 100.00% | Using index; Using temporary; Using filesort | 136.936 | 10.000 lookup internal, 124.658 detail, 10.000 grup, temporary table dan top-N sort. |
| Laporan | `top_products` / d | ref | idx_detail_product | idx_detail_product | 12 | 100.00% | NULL | 136.936 | 10.000 lookup internal, 124.658 detail, 10.000 grup, temporary table dan top-N sort. |

Median pada baris join adalah median seluruh query. `rows` dan `filtered` berasal dari estimasi EXPLAIN. Waktu, baris aktual, dan loops seluruh operator tersedia pada output [EXPLAIN ANALYZE](../results/phase3-20261226T090927Z/explain-analyze/). Nilai `rows` pada simpul ber-loop menggambarkan rata-rata per loop.

| Query prioritas | Waktu operator teratas | Actual rows dan loops utama | Bukti |
|---|---:|---|---|
| top_products | 166 ms | 10 hasil × 1, 124.658 hasil join × 1, lookup detail ~12,5 baris × 10.000 | [Plan aktual](../results/phase3-20261226T090927Z/explain-analyze/top_products.txt) |
| daily_sales | 26,7 ms | 30 hasil × 1, scan 50.000 × 1, 366 grup × 1 | [Plan aktual](../results/phase3-20261226T090927Z/explain-analyze/daily_sales.txt) |
| sum_sales | 14,2 ms | 1 hasil × 1, scan 50.000 × 1 | [Plan aktual](../results/phase3-20261226T090927Z/explain-analyze/sum_sales.txt) |
| product_search | 5,03 ms | 1 hasil × 1, reverse index scan 10.000 × 1 | [Plan aktual](../results/phase3-20261226T090927Z/explain-analyze/product_search.txt) |

Query write pada `index.php:10–11` diaudit dari source. Tambah produk menjalankan INSERT produk. Pembuatan transaksi menjalankan SELECT produk berdasarkan primary key dengan `FOR UPDATE`, INSERT penjualan, INSERT detail dan UPDATE stok dalam transaksi. Pengukuran mencakup lima GET dari baseline. Jalur POST, lookup penguncian, halaman pelanggan dan dua API berada di luar beban tersebut.

### SQL aktual

Parameter `?` pada daftar diisi `%%` untuk kedua parameter, dan pada pencarian diisi `%GENP0000001%` untuk kedua parameter. SQL berikut memakai binding yang sudah dituliskan sebagai literal.

**categories** (`index.php:13`)

```sql
SELECT id,name FROM categories ORDER BY name;
```

**product_options** (`index.php:13`)

```sql
SELECT id,name,price,stock FROM products WHERE stock>0 ORDER BY name LIMIT 500;
```

**customer_options** (`index.php:13`)

```sql
SELECT id,name FROM customers ORDER BY name LIMIT 500;
```

**count_products** (`index.php:18`)

```sql
SELECT COUNT(*) FROM products;
```

**count_customers** (`index.php:18`)

```sql
SELECT COUNT(*) FROM customers;
```

**count_sales** (`index.php:18`)

```sql
SELECT COUNT(*) FROM sales;
```

**sum_sales** (`index.php:18`)

```sql
SELECT COALESCE(SUM(total_amount),0) FROM sales WHERE status='Selesai';
```

**recent_sales** (`index.php:18`)

```sql
SELECT s.id,s.created_at,s.total_amount,COALESCE(c.name,'Pelanggan umum') customer,s.status FROM sales s LEFT JOIN customers c ON c.id=s.customer_id ORDER BY s.id DESC LIMIT 10;
```

**product_list** (`index.php:19`)

```sql
SELECT p.*,c.name category FROM products p LEFT JOIN categories c ON c.id=p.category_id WHERE p.name LIKE '%%' OR p.sku LIKE '%%' ORDER BY p.id DESC LIMIT 200;
```

**product_search** (`index.php:19`)

```sql
SELECT p.*,c.name category FROM products p LEFT JOIN categories c ON c.id=p.category_id WHERE p.name LIKE '%GENP0000001%' OR p.sku LIKE '%GENP0000001%' ORDER BY p.id DESC LIMIT 200;
```

**sales_list** (`index.php:21`)

```sql
SELECT s.*,COALESCE(c.name,'Pelanggan umum') customer FROM sales s LEFT JOIN customers c ON c.id=s.customer_id ORDER BY s.id DESC LIMIT 200;
```

**daily_sales** (`index.php:22`)

```sql
SELECT DATE(created_at) tanggal,COUNT(*) jumlah,SUM(total_amount) omzet FROM sales WHERE status='Selesai' GROUP BY DATE(created_at) ORDER BY tanggal DESC LIMIT 30;
```

**top_products** (`index.php:22`)

```sql
SELECT p.name,SUM(d.qty) qty,SUM(d.subtotal) omzet FROM sale_details d JOIN products p ON p.id=d.product_id GROUP BY p.id,p.name ORDER BY qty DESC LIMIT 10;
```

Bukti visual [EXPLAIN top products](../evidence/phase3-20261226T090927Z/7.1-explain/explain-top_products.png), [EXPLAIN ANALYZE top products](../evidence/phase3-20261226T090927Z/7.1-explain/explain-analyze-top_products.png), [EXPLAIN harian](../evidence/phase3-20261226T090927Z/7.1-explain/explain-daily_sales.png), dan [EXPLAIN ANALYZE harian](../evidence/phase3-20261226T090927Z/7.1-explain/explain-analyze-daily_sales.png). Data mentah mencakup [EXPLAIN](../results/phase3-20261226T090927Z/explain/) dan [lima sampel per query](../results/phase3-20261226T090927Z/query-timing/).
