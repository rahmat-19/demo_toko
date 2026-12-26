# Laporan Phase 3 — Analisis Query dan Identifikasi Bottleneck

Pengambilan bukti dimulai 26 Desember 2026 pukul 09:09:27 UTC pada Demo Toko lokal. Baseline Phase 2 dan dataset yang sama menjadi acuan. Arsip menyimpan output mentah, dan PNG diberi label visualisasi hasil query aktual. [Manifest bukti](../evidence/phase3-20261226T090927Z/MANIFEST.tsv).

## 7.1 Memeriksa Query dengan EXPLAIN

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

## 7.2 Memeriksa Indeks

SHOW INDEX dan SHOW CREATE TABLE dijalankan pada kelima tabel. Cardinality di bawah adalah estimasi server. Metadata sebelum dan sesudah diperiksa untuk memastikan definisi tetap sama.

```sql
SHOW INDEX FROM products;
SHOW INDEX FROM categories;
SHOW INDEX FROM customers;
SHOW INDEX FROM sales;
SHOW INDEX FROM sale_details;
```

| Tabel | Nama indeks | Kolom | Urutan | Jenis | Cardinality | Penggunaan dan temuan |
|---|---|---|---:|---|---:|---|
| categories | PRIMARY | id | 1 | Unik / BTREE | 13 | Identitas baris dan join sesuai tabel |
| products | PRIMARY | id | 1 | Unik / BTREE | 9792 | Identitas baris dan join sesuai tabel |
| products | sku | sku | 1 | Unik / BTREE | 9792 | Keunikan SKU. Wildcard awal membatasi pemanfaatan indeks |
| products | idx_product_name | name | 1 | Nonunik / BTREE | 9792 | Urutan pilihan produk dan covering scan top products |
| products | idx_product_category | category_id | 1 | Nonunik / BTREE | 30 | Relasi produk ke kategori |
| customers | PRIMARY | id | 1 | Unik / BTREE | 5047 | Identitas baris dan join sesuai tabel |
| customers | customer_code | customer_code | 1 | Unik / BTREE | 5000 | Keunikan kode pelanggan |
| customers | idx_customer_name | name | 1 | Nonunik / BTREE | 5000 | Urutan pilihan pelanggan |
| sales | PRIMARY | id | 1 | Unik / BTREE | 48827 | Identitas baris dan join sesuai tabel |
| sales | idx_sales_created | created_at | 1 | Nonunik / BTREE | 48827 | Kandidat plan laporan harian. Tidak dipilih |
| sales | idx_sales_customer | customer_id | 1 | Nonunik / BTREE | 4944 | Relasi transaksi ke pelanggan |
| sale_details | PRIMARY | id | 1 | Unik / BTREE | 124500 | Identitas baris dan join sesuai tabel |
| sale_details | idx_detail_sale | sale_id | 1 | Nonunik / BTREE | 50098 | Relasi detail ke transaksi |
| sale_details | idx_detail_product | product_id | 1 | Nonunik / BTREE | 10241 | Lookup detail per produk pada top products |

`idx_detail_product` digunakan untuk lookup pada join laporan. Karena laporan harus membaca qty dan subtotal, indeks yang hanya memuat kunci produk tersebut tidak covering untuk agregasi. Memeringkat nilai SUM tetap memerlukan penghitungan grup. `idx_sales_created` menjadi kandidat untuk laporan harian, tetapi query memakai pengelompokan `DATE(created_at)` dan tidak membatasi rentang tanggal. Filter status meloloskan 50.000 dari 50.000 baris. Indeks status tunggal karena itu belum memiliki alasan selektivitas pada dataset ini. Pada pencarian substring, indeks B-tree tetap berperan untuk urutan atau keunikan sesuai plan dan schema, sedangkan pola dengan wildcard awal menghalangi range lookup langsung.

[Output SHOW INDEX dan SHOW CREATE TABLE](../results/phase3-20261226T090927Z/indexes/) dan [PNG indeks kelima tabel](../evidence/phase3-20261226T090927Z/7.2-indexes/).

## 7.3 Menguji Dugaan N+1

Pengujian dilakukan tanpa container k6 aktif. Nilai awal `general_log=0` dan `log_output=FILE` disimpan. Pengaturan sementara memakai `TABLE` dan `ON`. Untuk setiap GET, dua timestamp server membatasi jendela satu request. Thread unik dipilih dari SELECT kategori pertama, lalu semua event SELECT pada thread tersebut diperiksa. Health check `SELECT 1` dan koneksi administratif berada di luar thread target.

```sql
SET GLOBAL log_output = 'TABLE';
SET GLOBAL general_log = 'ON';
-- Gunakan batas waktu dan thread aktual pada file SQL per fitur.
SELECT event_time, thread_id, command_type, argument
FROM mysql.general_log
WHERE event_time BETWEEN :start AND :end AND thread_id = :thread_id
  AND command_type IN ('Query', 'Prepare', 'Execute')
ORDER BY event_time;
```

Event `Prepare` dipertahankan untuk audit. Hitungan memakai satu event `Execute` per eksekusi native PDO dan `Query` jika ada. Percobaan pertama mencari kategori pada event `Query` saja dan gagal mengatribusi koneksi. Konfigurasi dipulihkan, lalu run final memakai event `Execute` juga untuk identifikasi. Konfigurasi akhir terverifikasi kembali ke `0 / FILE`. Riwayat log dipertahankan.

| Fitur | Total query per request | Query berulang | Pola query | N+1 | Bukti |
|---|---:|---:|---|---|---|
| dashboard | 8 | 0 | 3 SELECT bersama + 5 SELECT fitur | NOT FOUND | [Thread 9945](../results/phase3-20261226T090927Z/general-log/dashboard.tsv) |
| products | 4 | 0 | 3 SELECT bersama + 1 SELECT fitur | NOT FOUND | [Thread 9950](../results/phase3-20261226T090927Z/general-log/products.tsv) |
| search | 4 | 0 | 3 SELECT bersama + 1 SELECT fitur | NOT FOUND | [Thread 9955](../results/phase3-20261226T090927Z/general-log/search.tsv) |
| sales | 4 | 0 | 3 SELECT bersama + 1 SELECT fitur | NOT FOUND | [Thread 9960](../results/phase3-20261226T090927Z/general-log/sales.tsv) |
| reports | 5 | 0 | 3 SELECT bersama + 2 SELECT fitur | NOT FOUND | [Thread 9965](../results/phase3-20261226T090927Z/general-log/reports.tsv) |

Loop template pada `index.php:16,18–22` membaca data yang sudah tersedia atau mengiterasi hasil eksekusi yang sudah dilakukan. Produk dan transaksi menerima relasi melalui JOIN. Lookup 10.000 kali pada operator nested loop laporan adalah kerja internal satu statement MySQL. Tiga prefetch pada baris 13 berulang antarre­quest dengan jumlah tetap. Pola N+1 aplikasi tidak tampak pada kelima GET terukur.

[Bukti visual General Log dan hitungan per request](../evidence/phase3-20261226T090927Z/7.3-n-plus-one/) serta [konfigurasi sebelum dan sesudah](../results/phase3-20261226T090927Z/general-log/).

## 7.4 Menetapkan Akar Masalah

Dataset berjumlah 189.688 record. Ringkasan k6 tersimpan menunjukkan 1.630 request, rata-rata 58,82 ms, p95 266,25 ms, 8,94 RPS setelah pembulatan, dan error HTTP 0%. Angka 8,95 RPS pada ringkasan awal dikoreksi berdasarkan JSON. P95 fitur dashboard 43,71 ms, produk 10,84 ms, pencarian 20,69 ms, transaksi 13,12 ms, dan laporan 326,52 ms.

| Kondisi | CPU MySQL rata-rata | RAM MySQL maksimum |
|---|---:|---:|
| Idle | 0,99% | 417,20 MiB |
| 5 VU | 37,57% | 549,20 MiB |
| 10 VU | 79,77% | 586,00 MiB |
| 20 VU | 145,42% | 784,30 MiB |

| Gejala | Bukti aktual | Akar masalah dan klasifikasi | Rencana tindakan dan prioritas |
|---|---|---|---|
| Laporan memiliki p95 tertinggi | p95 326,52 ms pada baseline dan 1.058,69 ms pada load 20 VU. Top products median 136,936 ms. Plan memproses 124.658 detail, 10.000 grup dan sort. Digest menunjukkan 12 temporary table on disk dalam 12 eksekusi tercatat. | **CONFIRMED**. Agregasi dan pemeringkatan detail adalah komponen SQL termahal yang terukur pada laporan. | **High**. Uji alternatif agregasi dengan hasil identik, evaluasi biaya lookup dan temporary table, serta bandingkan plan dan p95. |
| Agregasi harian menambah waktu laporan | Median 19,456 ms. Plan scan 50.000 baris dan agregasi 366 grup. | **CONFIRMED**. Pemrosesan seluruh riwayat Selesai diperlukan oleh bentuk query saat ini sebelum limit. | **Medium**. Evaluasi cara menghitung ringkasan harian. Pertimbangkan filter rentang hanya bila sesuai kebutuhan fitur. |
| Dashboard melakukan scan agregat | SUM median 8,706 ms dan membaca 50.000 baris. Dashboard juga menjalankan tiga COUNT dan satu daftar terbaru. | **CONFIRMED**. Agregat penuh berkontribusi pada biaya SQL dashboard. | **Medium**. Ukur biaya agregat dan evaluasi ringkasan dengan semantik setara. |
| Pencarian SKU menelusuri indeks | 10.000 entri primary index diperiksa, satu hasil, median 4,314 ms, p95 HTTP 20,69 ms. | **CONFIRMED** untuk pola scan. Dampak pada baseline lebih kecil daripada laporan. | **Low**. Evaluasi kebutuhan substring dan pola pencarian yang lebih selektif. |
| Prefetch tetap pada semua GET | Tiga SELECT bersama dari baris 13 muncul pada setiap request. Opsi stok dan pelanggan dirender di halaman transaksi. | **CONFIRMED**. Query pilihan tetap berjalan di luar halaman pemakai. | **Low**. Evaluasi pemuatan data hanya pada halaman yang memakainya dan ukur selisih. |
| Dugaan N+1 produk atau transaksi | 4 eksekusi per request pada kedua fitur dan nol query berulang per thread. | **NOT FOUND** pada GET yang diperiksa. | **Low**. Simpan hitungan sebagai titik pembanding. |
| Dugaan antrean, lock, atau saturasi sebagai penyebab lonjakan | `data_lock_waits` dan `Innodb_row_lock_current_waits` bernilai 0 pada snapshot diagnostik. CPU MySQL naik bersama VU. | **INCONCLUSIVE** untuk periode beban Phase 2. Snapshot idle hanya menangkap keadaan sesaat. | **Medium**. Pertimbangkan sampling wait per query pada pengujian beban terpisah. |
| Dugaan penggunaan disk sementara memperbesar tail latency | Digest top products menunjukkan temporary table on disk dan EXPLAIN menunjukkan agregasi sementara. | **SUSPECTED** untuk besaran kontribusi I/O terhadap p95; pengaruh tiap faktor belum diisolasi. | **Medium**. Ambil delta per digest pada beban terkontrol dan uji pengaruhnya terhadap p95. |

SHOW FULL PROCESSLIST, status koneksi, data lock waits, konfigurasi consumer, dan statistik digest tersedia pada [diagnostik sebelum dan sesudah](../results/phase3-20261226T090927Z/diagnostics/). Performance Schema aktif. Statistik digest dan status global bersifat kumulatif, mencakup aktivitas dari luar lima GET ini. Pengukuran SQL memakai satu koneksi per query, lima sampel dengan buffer hangat, dan tanpa beban k6. Temuan ini mendukung prioritas observasi, dengan pengaruh konkurensi dan perubahan algoritme tetap memerlukan pengujian lanjutan.

[Visualisasi perbandingan median SQL](../evidence/phase3-20261226T090927Z/7.4-root-cause/perbandingan-waktu-query.png).

### Validasi akhir

Kelima endpoint mengembalikan HTTP 200 dan penanda konten sesuai. COUNT awal dan akhir masing-masing 30 kategori, 10.000 produk, 5.000 pelanggan, 50.000 transaksi dan 124.658 detail. SHA-256 file aplikasi, definisi tabel dan indeks cocok sebelum dan sesudah. General Log dikembalikan ke konfigurasi awal. Ringkasan Phase 2 tersedia di direktori semula. Phase 3 selesai pada tahap analisis. [Output validasi](../results/phase3-20261226T090927Z/summary/validation.txt).
