# Laporan Akhir Pengujian Kinerja Demo Toko

Pengujian dijalankan pada stack Docker Compose lokal dengan PHP 8.3, Apache, MySQL 8.0, phpMyAdmin, dan Grafana k6. Aplikasi merupakan sistem praktikum toko dengan lima alur baca yang diukur. Dataset sintetis berisi 189.688 record bisnis.

| Bagian | Ringkasan | Laporan |
|---|---|---|
| Phase 1 | Dockerisasi, healthcheck, seeding dan verifikasi dataset | [Progres proyek](PROJECT_PROGRESS.md) |
| Phase 2 | Baseline seluruh skenario dan profil Docker Stats | [Baseline](BASELINE.md) |
| 7.1–7.4 | Pembuktian plan, indeks, hitungan query, dan bottleneck laporan | [Analisis Phase 3](PHASE3_REPORT.md) |
| 8.1–8.5 | Optimasi pencarian dan laporan, cache kategori, dan uji transaksi | [Phase 4](PHASE4_REPORT.md) |
| 9 | Retest skenario yang sama dan perbandingan resource serta waktu SQL | [Phase 5](PHASE5_REPORT.md) |
| 10–11 | Analisis hasil, keterbatasan, rekomendasi, dan bukti | [Phase 6](PHASE6_REPORT.md) |

## Baseline dan retest utama

| Metrik | Sebelum | Sesudah |
|---|---:|---:|
| Request baseline | 1.630 | 1.700 |
| Check lulus baseline | 1.630 | 1.700 |
| Rata-rata HTTP | 58,82 ms | 21,02 ms |
| P95 HTTP | 266,25 ms | 53,35 ms |
| Throughput | 8,94 req/s | 9,24 req/s |
| Error HTTP | 0% | 0% |
| P95 laporan | 326,52 ms | 54,38 ms |
| CPU MySQL rata-rata | 50,76% | 17,36% |
| RAM MySQL puncak | 549,10 MiB | 521,40 MiB |

Baseline retest lulus threshold error HTTP di bawah 1% dan p95 di bawah 2.000 ms. Agregasi produk terlaris tetap menjadi salah satu pekerjaan SQL utama setelah optimasi, dengan median 20,241 ms pada pengukuran tersendiri.

## Kesimpulan

P95 baseline turun 79,96%, p95 laporan turun 83,35%, dan CPU MySQL rata-rata turun sekitar 65,8%. Ketiga hasil konsisten dengan pengurangan pekerjaan di plan laporan. Delapan skenario valid selesai dengan error HTTP 0% dan seluruh check lulus. Peningkatan agregat berjalan bersama regresi lokal, termasuk p95 dashboard pada 20 VU dan p95 transaksi pada 10 VU. Pengukuran ulang dashboard dan transaksi layak diprioritaskan sebelum perubahan lebih lanjut.

Perubahan kategori, TTL, hit cache, stok cukup, stok kurang, dan rollback setelah kegagalan UPDATE telah diuji pada skema terisolasi. Dataset benchmark terverifikasi melalui COUNT dan checksum sebelum dan sesudah. Tiga skenario yang terkena idle sleep digantikan oleh pengulangan yang terprofil baik, dan log percobaan awal disimpan.

[CSV perbandingan](../comparison.csv) · [Manifest bukti](../evidence/phase6/MANIFEST.tsv) · [Arsip hasil](../phase-4-6-results.zip)
