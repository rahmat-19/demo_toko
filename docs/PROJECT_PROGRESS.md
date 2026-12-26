# Project Progress

## Phase 1 — Dockerization dan Persiapan

Status implementasi dan verifikasi runtime: selesai pada 26 Desember 2026.

### Selesai di source

- Audit source, skema, endpoint, query, dan seeder
- PHP 8.3 Apache dengan `pdo_mysql`; MySQL 8.0; phpMyAdmin; Grafana k6
- Environment config dengan hostname `db`, initial import, persistent volume, healthcheck
- Seed guard, validasi COUNT, smoke test, Makefile, dokumentasi, dan direktori kerja

### Endpoint

| Fitur | URL |
|---|---|
| Dashboard | `/index.php?page=dashboard` |
| Produk | `/index.php?page=products` |
| Pencarian | `/index.php?page=products&q=Produk%20Demo%201` |
| Pelanggan | `/index.php?page=customers` |
| Transaksi | `/index.php?page=sales` |
| Laporan | `/index.php?page=reports` |
| Health API | `/index.php?api=health` |
| Products API | `/index.php?api=products&q=demo` |

Base URL adalah `http://localhost:8080`.

### Hasil runtime dan COUNT aktual

- `docker compose up -d --build`: berhasil.
- Runtime aplikasi: PHP 8.3.38; extension `pdo_mysql` terpasang.
- `app`, `db`, dan `phpmyadmin`: berjalan dan healthy.
- Import awal: berhasil dengan COUNT 30 kategori, 10 produk, 5 pelanggan, 0 sales, 0 details.
- Seed: selesai untuk tambahan 9.990 produk, 4.995 pelanggan, dan 50.000 sales.
- COUNT aktual: 30 kategori, 10.000 produk, 5.000 pelanggan, 50.000 sales, 124.658 sale details.
- Persistence: MySQL direstart; seluruh COUNT tetap sama.
- Health/database connection: HTTP 200 dan JSON menyatakan `database=connected`.
- Dashboard, produk, pencarian produk, pelanggan, transaksi, laporan: seluruhnya HTTP 200.
- Pencarian `Produk Demo 1`: response memuat produk yang dicari.
- phpMyAdmin pada port 8081: HTTP response memuat halaman phpMyAdmin.
- Grafana k6 smoke: 2/2 checks lulus; 0% request failed.
- MySQL: hanya terlihat sebagai port container `3306/tcp`/`33060/tcp`, tanpa published host port.

### Blocker

Tidak ada blocker Phase 1.

### Batasan

Belum dilakukan baseline load test, profiling, analisis bottleneck, optimasi, caching, atau redesign. Phase 1 berhenti setelah verifikasi environment.

## Phase 2 — Baseline Performance Testing dan Resource Profiling

Selesai pada 26 Desember 2026. Delapan eksekusi k6 berjalan berurutan dan selesai dengan exit code 0. Baseline mencatat 1.630 request, 1.630 check lulus, 0% error HTTP, rata-rata 58,82 ms, dan p95 266,25 ms. Seluruh COUNT dataset sebelum dan sesudah pengujian cocok.

[Laporan baseline](BASELINE.md) memuat profil Docker Stats, grafik, dan tabel per endpoint. [Verifikasi endpoint](ENDPOINT_VERIFICATION.md) memuat rute dan bukti respons. Ringkasan JSON, log, CSV, snapshot SQL, dan arsip source tersimpan di `results/20261226T080510Z/`. Bukti halaman tersimpan di `evidence/phase2-20261226T080510Z/`.

## Phase 3 — Analisis Query dan Identifikasi Bottleneck

Selesai pada 26 Desember 2026. MySQL 8.0.46 menjalankan EXPLAIN, EXPLAIN ANALYZE, dan lima pengukuran SELECT untuk 13 bentuk query GET. Agregasi produk terlaris menjadi prioritas utama dengan median 136,936 ms dan 124.658 baris detail pada hasil join. General Log mencatat 8, 4, 4, 4, dan 5 eksekusi SELECT pada kelima fitur. Dugaan N+1 tidak terbukti pada request terukur.

Kondisi General Log kembali ke `0 / FILE`. COUNT, definisi tabel dan indeks, serta checksum source tetap identik. Kelima endpoint lulus verifikasi pascauji.

[Laporan Phase 3](PHASE3_REPORT.md), [hasil mentah](../results/phase3-20261226T090927Z/), [manifest 14 PNG](../evidence/phase3-20261226T090927Z/MANIFEST.tsv), dan [arsip](../phase-3-results.zip) tersedia.

## Phase 4–6 — Optimasi, Retest dan Laporan Akhir

Selesai pada 26 Desember 2026. Optimasi meliputi akses covering untuk pencarian produk dan laporan, agregasi detail sebelum JOIN nama produk, pemuatan opsi formulir sesuai halaman, dan cache kategori 60 detik dengan pemicu revisi. Uji transaksi dan cache lulus pada database uji yang dipulihkan dari snapshot. Dataset benchmark memiliki checksum yang sama sebelum dan sesudah.

Delapan skenario retest valid selesai dengan exit code 0. Baseline mencatat p95 53,35 ms, 9,24 req/s, 0% error dan 1.700 dari 1.700 check lulus. Tiga skenario terdampak idle sleep diulang dengan pencegah sleep aktif. Laporan mencatat perbaikan dan regresi yang terukur.

[Laporan akhir](FINAL_REPORT.md) · [Phase 4](PHASE4_REPORT.md) · [Phase 5](PHASE5_REPORT.md) · [Phase 6](PHASE6_REPORT.md) · [CSV](../comparison.csv) · [ZIP](../phase-4-6-results.zip)
