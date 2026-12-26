# Demo Toko - Environment Baseline

Demo Toko adalah aplikasi praktikum Pengujian Kinerja Aplikasi berbasis PHP dan MySQL. Phase 1 memindahkan environment asli dari XAMPP ke Docker Compose tanpa redesign, optimasi query, caching, penghilangan N+1, atau perubahan logika fitur.

## Layanan

| Layanan | Image/runtime | Akses |
|---|---|---|
| Aplikasi | PHP 8.3 + Apache + `pdo_mysql` | http://localhost:8080 |
| Database | MySQL 8.0 | hanya jaringan internal Compose (`db:3306`) |
| phpMyAdmin | phpMyAdmin | http://localhost:8081 |
| Load-test CLI | Grafana k6 | profile Compose `tools` |

MySQL tidak memublikasikan port ke host. Data MySQL disimpan dalam named volume `mysql_data`; `database.sql` hanya diimpor otomatis saat volume database pertama kali dibuat.

## Menjalankan

Prasyarat: Docker Engine/Desktop dengan Compose v2 dan `make` (opsional).

```sh
cp .env.example .env
docker compose up -d --build
docker compose ps
```

Atau jalankan `make up`. Kredensial contoh hanya untuk pengembangan lokal; ubah nilai `.env` bila diperlukan. Detail instalasi dan troubleshooting ada di [docs/INSTALLATION.md](docs/INSTALLATION.md).

## Dataset

Skema awal berisi 30 kategori, 10 produk, 5 pelanggan, dan belum memiliki transaksi. Untuk menghasilkan target total 10.000 produk, 5.000 pelanggan, dan 50.000 transaksi:

```sh
make seed
```

Script memeriksa data awal, menjalankan generator asli sebagai `seed_data.php 9990 4995 50000`, lalu menampilkan COUNT semua tabel. Seeder hanya boleh dijalankan sekali dari kondisi awal agar data tidak berlipat. Setiap transaksi mempunyai 1–4 detail acak, sehingga jumlah `sale_details` tidak deterministik dan harus dilaporkan berdasarkan hasil COUNT, bukan klaim target. Lihat [docs/DATABASE.md](docs/DATABASE.md).

## Verifikasi dan k6

```sh
make validate
make smoke
make k6-version
docker compose --profile tools run --rm k6 run /performance-test/smoke.js
```

Endpoint penting:

- Dashboard: `http://localhost:8080/index.php?page=dashboard`
- Produk: `http://localhost:8080/index.php?page=products`
- Pencarian produk: `http://localhost:8080/index.php?page=products&q=Produk%20Demo%201`
- Pelanggan: `http://localhost:8080/index.php?page=customers`
- Transaksi: `http://localhost:8080/index.php?page=sales`
- Laporan: `http://localhost:8080/index.php?page=reports`
- Health API: `http://localhost:8080/index.php?api=health`
- Products API: `http://localhost:8080/index.php?api=products&q=demo`

## Perintah Make

`make build`, `make up`, `make down`, `make restart`, `make status`, `make logs`, `make seed`, `make validate`, `make smoke`, dan `make k6-version`.

## Struktur

- `performance-test/`: skenario k6 Phase 2
- `results/`: hasil pengujian yang tidak dilacak Git
- `evidence/`: bukti verifikasi yang tidak dilacak Git
- `scripts/`: seed, validasi COUNT, dan smoke test
- `docs/`: arsitektur, instalasi, database, dan progres

Project ini untuk pengujian lokal/akademik dan tidak memiliki autentikasi. Jangan menjalankan load test terhadap sistem tanpa izin.

## Pengujian Phase 2

Jalankan `sh scripts/run-phase2.sh` saat stack dan dataset baseline tersedia. Runner memvalidasi endpoint, merekam lingkungan dan snapshot SQL, lalu menjalankan skenario secara berurutan. Eksekusi ulang memakai direktori bertimestamp di `results/`. Lihat [laporan baseline](docs/BASELINE.md) dan [verifikasi endpoint](docs/ENDPOINT_VERIFICATION.md).

## Migrasi optimasi

Volume baru menjalankan `database.sql` lalu `migrations/phase4.sql` saat inisialisasi. Untuk volume Phase 1–3 yang masih memakai skema awal, buat backup dan jalankan migrasi sekali sebelum membangun image aplikasi baru.

```sh
docker compose exec -T db sh -ec 'MYSQL_PWD="$MYSQL_ROOT_PASSWORD" exec mysql -u root "$MYSQL_DATABASE"' < migrations/phase4.sql
docker compose up -d --build --wait
```

Migrasi menambahkan indeks, kolom tanggal terhitung, dan token revisi cache. Zona waktu MySQL dalam pengujian tetap mengikuti konfigurasi Docker baseline. Pada deployment ini, cache kategori disimpan di direktori temporer container selama 60 detik. Perubahan kategori melalui INSERT, UPDATE, atau DELETE mengganti revisi dalam transaksi yang sama, sehingga permintaan berikutnya memuat ulang kategori. Cache terisi kembali setelah container dibuat ulang.
