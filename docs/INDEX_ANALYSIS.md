# Analisis Indeks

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
