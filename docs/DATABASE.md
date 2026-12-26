# Database

## Skema

- `categories` 1—N `products`
- `customers` 1—N `sales` (customer boleh null)
- `sales` 1—N `sale_details`
- `products` 1—N `sale_details`

`database.sql` memasukkan 30 kategori, 5 pelanggan, dan 10 produk contoh. Indeks dan foreign key berasal dari source awal; Phase 1 tidak menambahkan indeks optimasi.

## Audit seeder

`seed_data.php` menerima jumlah data yang **ditambahkan**, bukan total akhir. Produk memakai SKU `GENP...`, pelanggan memakai kode `GENC...`, dan keduanya menggunakan `INSERT IGNORE`; sales selalu ditambahkan. Setiap sale berstatus `Selesai`, bertanggal acak dalam satu tahun, dan memiliki 1–4 detail acak. Commit berlangsung setiap 1.000 transaksi.

Karena data awal sudah berisi 10 produk dan 5 pelanggan, runner menjalankan `php seed_data.php 9990 4995 50000`. Target total adalah 30 kategori, 10.000 produk, 5.000 pelanggan, dan 50.000 sales. Detail memiliki rentang teoretis 50.000–200.000 dan nilai harapan sekitar 125.000. Target hanya dianggap tercapai setelah `make validate` menampilkan COUNT aktual.

## Koneksi

Nilai koneksi berasal dari environment. Host dari container aplikasi adalah `db`, port 3306. MySQL tidak diekspos ke host. Nilai `.env.example` hanya untuk development lokal.

## Hasil aktual

Validasi pada 26 Desember 2026 setelah seeding, lalu diulang setelah container MySQL direstart:

| Tabel | COUNT aktual |
|---|---:|
| `categories` | 30 |
| `products` | 10.000 |
| `customers` | 5.000 |
| `sales` | 50.000 |
| `sale_details` | 124.658 |

Jumlah detail merupakan hasil aktual generator acak dan tidak dinormalisasi ke 150.000.
