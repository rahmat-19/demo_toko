# Phase 5 — Pengujian ulang

Retest memakai MacBook Air ARM64 dengan 8 CPU logis, RAM host 16 GiB, dan Docker VM 8 vCPU, sekitar 7,75 GiB RAM. PHP 8.3.38, Apache 2.4.72, MySQL 8.0.46, Docker Engine 29.5.3, Compose 5.1.4, dan k6 2.4.0 sama dengan baseline. Hash ketujuh file k6 cocok. Dataset terdiri dari 30 kategori, 10.000 produk, 5.000 pelanggan, 50.000 transaksi dan 124.658 detail.

Urutan pengujian pertama adalah smoke, baseline, load 5 VU, load 10 VU, load 20 VU, stress, spike, dan soak. Setiap VU memakai lima GET, SKU, think time, threshold, dan durasi yang sama dengan [Phase 2](BASELINE.md). Docker Stats merekam resource selama skenario berlangsung. Rata-rata dan p95 HTTP disajikan dalam ms, throughput dalam request/detik, dan error dalam persen.

## Penanganan idle sleep

Mac masuk idle sleep selama bagian dari load 5 VU, stress, dan soak pada percobaan pertama. CSV menunjukkan interval maksimum berturut-turut 80, 348, dan 317 detik. [Log daya host](../results/phase4/host-idle-sleep.txt) mengonfirmasi waktunya. Keluaran percobaan pertama disimpan. Ketiga skenario tersebut dijalankan ulang secara berurutan dengan pencegah idle sleep `caffeinate -i`. Perbandingan memakai hasil pengulangan untuk ketiga skenario itu dan hasil percobaan pertama untuk lima skenario lain.

Runner pertama menyelesaikan kedelapan skenario dan menulis status masing-masing. Perubahan file runner ketika proses shell masih membacanya mengganggu perintah COUNT terakhir. COUNT dijalankan ulang secara terpisah dan cocok dengan preflight. Runner pengulangan memakai salinan skrip yang sudah lolos pemeriksaan sintaks.

## Metode perbandingan

`Δ% = 100 × (sesudah − sebelum) / sebelum`. Delta untuk nilai awal nol tidak terdefinisi. Request total dan throughput dapat berubah pada model VU tertutup karena iterasi selesai lebih cepat atau lambat. Error agregat memakai `http_req_failed`. Error per endpoint memasukkan kegagalan penanda konten. Kolom check menunjukkan jumlah keberhasilan.

CPU memakai persentase Docker Stats dengan kemungkinan nilai di atas 100% pada host multi-core. RAM puncak dilaporkan dalam MiB. Network dan disk memakai selisih counter kumulatif dibagi durasi, dirata-ratakan berbobot interval. Format counter Docker yang dibulatkan membatasi resolusi nilai kecil. Waktu SQL adalah lima eksekusi terpisah dari run HTTP dalam kondisi buffer hangat.

## Hasil per skenario

| Skenario | Avg ms (Δ%) | p95 ms (Δ%) | Req/s (Δ%) | Error % | Request | Check lulus |
|---|---:|---:|---:|---:|---:|---:|
| smoke | 61.46 → 24.28 (-60.50%) | 227.83 → 54.20 (-76.21%) | 0.94 → 0.97 (3.57%) | 0.00 → 0.00 | 30 → 30 | 30 → 30 |
| baseline | 58.82 → 21.02 (-64.25%) | 266.25 → 53.35 (-79.96%) | 8.94 → 9.24 (3.35%) | 0.00 → 0.00 | 1630 → 1700 | 1630 → 1700 |
| load-5vu | 89.71 → 27.82 (-68.99%) | 381.06 → 59.34 (-84.43%) | 4.58 → 4.85 (6.01%) | 0.00 → 0.00 | 275 → 300 | 275 → 300 |
| load-10vu | 110.81 → 28.81 (-74.00%) | 552.08 → 70.02 (-87.32%) | 8.51 → 9.70 (13.95%) | 0.00 → 0.00 | 555 → 600 | 555 → 600 |
| load-20vu | 117.01 → 33.05 (-71.75%) | 589.01 → 81.57 (-86.15%) | 17.21 → 18.64 (8.34%) | 0.00 → 0.00 | 1110 → 1200 | 1110 → 1200 |
| stress | 55.40 → 16.42 (-70.37%) | 262.58 → 50.70 (-80.69%) | 19.04 → 19.55 (2.69%) | 0.00 → 0.00 | 1970 → 2040 | 1970 → 2040 |
| spike | 74.78 → 32.43 (-56.63%) | 281.89 → 53.01 (-81.19%) | 9.73 → 10.14 (4.31%) | 0.00 → 0.00 | 590 → 610 | 590 → 610 |
| soak | 85.44 → 29.90 (-65.00%) | 433.96 → 74.33 (-82.87%) | 9.18 → 9.69 (5.58%) | 0.00 → 0.00 | 2770 → 2950 | 2770 → 2950 |

## Hasil per skenario dan endpoint

| Skenario | Fitur | Avg ms (Δ%) | p95 ms (Δ%) | Req/s (Δ%) | Error % | Request | Check lulus |
|---|---|---:|---:|---:|---:|---:|---:|
| smoke | dashboard | 36.07 → 35.92 (-0.43%) | 45.48 → 42.04 (-7.56%) | 0.19 → 0.19 (3.57%) | 0.00 → 0.00 | 6 → 6 | 6 → 6 |
| smoke | products | 8.31 → 7.58 (-8.78%) | 10.59 → 11.54 (8.92%) | 0.19 → 0.19 (3.57%) | 0.00 → 0.00 | 6 → 6 | 6 → 6 |
| smoke | search | 17.25 → 14.91 (-13.57%) | 19.75 → 15.92 (-19.40%) | 0.19 → 0.19 (3.57%) | 0.00 → 0.00 | 6 → 6 | 6 → 6 |
| smoke | sales | 10.99 → 11.23 (2.18%) | 12.34 → 12.67 (2.69%) | 0.19 → 0.19 (3.57%) | 0.00 → 0.00 | 6 → 6 | 6 → 6 |
| smoke | reports | 234.68 → 51.76 (-77.95%) | 279.42 → 55.23 (-80.24%) | 0.19 → 0.19 (3.57%) | 0.00 → 0.00 | 6 → 6 | 6 → 6 |
| baseline | dashboard | 26.72 → 31.51 (17.93%) | 43.71 → 41.80 (-4.37%) | 1.79 → 1.85 (3.35%) | 0.00 → 0.00 | 326 → 340 | 326 → 340 |
| baseline | products | 6.01 → 4.57 (-23.95%) | 10.84 → 7.53 (-30.52%) | 1.79 → 1.85 (3.35%) | 0.00 → 0.00 | 326 → 340 | 326 → 340 |
| baseline | search | 12.11 → 10.63 (-12.23%) | 20.69 → 15.08 (-27.12%) | 1.79 → 1.85 (3.35%) | 0.00 → 0.00 | 326 → 340 | 326 → 340 |
| baseline | sales | 7.78 → 9.45 (21.38%) | 13.12 → 12.47 (-4.97%) | 1.79 → 1.85 (3.35%) | 0.00 → 0.00 | 326 → 340 | 326 → 340 |
| baseline | reports | 241.46 → 48.96 (-79.72%) | 326.52 → 54.38 (-83.35%) | 1.79 → 1.85 (3.35%) | 0.00 → 0.00 | 326 → 340 | 326 → 340 |
| load-5vu | dashboard | 36.66 → 43.01 (17.34%) | 48.36 → 52.23 (8.00%) | 0.92 → 0.97 (6.01%) | 0.00 → 0.00 | 55 → 60 | 55 → 60 |
| load-5vu | products | 9.81 → 7.72 (-21.29%) | 17.42 → 10.86 (-37.64%) | 0.92 → 0.97 (6.01%) | 0.00 → 0.00 | 55 → 60 | 55 → 60 |
| load-5vu | search | 18.48 → 15.81 (-14.41%) | 25.43 → 20.33 (-20.03%) | 0.92 → 0.97 (6.01%) | 0.00 → 0.00 | 55 → 60 | 55 → 60 |
| load-5vu | sales | 13.05 → 12.06 (-7.61%) | 16.83 → 18.83 (11.86%) | 0.92 → 0.97 (6.01%) | 0.00 → 0.00 | 55 → 60 | 55 → 60 |
| load-5vu | reports | 370.54 → 60.48 (-83.68%) | 404.49 → 98.46 (-75.66%) | 0.92 → 0.97 (6.01%) | 0.00 → 0.00 | 55 → 60 | 55 → 60 |
| load-10vu | dashboard | 25.20 → 46.32 (83.80%) | 45.88 → 57.28 (24.86%) | 1.70 → 1.94 (13.95%) | 0.00 → 0.00 | 111 → 120 | 111 → 120 |
| load-10vu | products | 7.78 → 5.86 (-24.65%) | 11.11 → 8.89 (-20.02%) | 1.70 → 1.94 (13.95%) | 0.00 → 0.00 | 111 → 120 | 111 → 120 |
| load-10vu | search | 14.21 → 14.17 (-0.26%) | 21.42 → 18.43 (-13.98%) | 1.70 → 1.94 (13.95%) | 0.00 → 0.00 | 111 → 120 | 111 → 120 |
| load-10vu | sales | 8.82 → 12.67 (43.69%) | 13.30 → 19.84 (49.14%) | 1.70 → 1.94 (13.95%) | 0.00 → 0.00 | 111 → 120 | 111 → 120 |
| load-10vu | reports | 498.06 → 65.01 (-86.95%) | 756.09 → 77.50 (-89.75%) | 1.70 → 1.94 (13.95%) | 0.00 → 0.00 | 111 → 120 | 111 → 120 |
| load-20vu | dashboard | 102.02 → 73.94 (-27.52%) | 63.77 → 95.35 (49.52%) | 3.44 → 3.73 (8.34%) | 0.00 → 0.00 | 222 → 240 | 222 → 240 |
| load-20vu | products | 7.06 → 4.70 (-33.41%) | 11.31 → 7.24 (-36.05%) | 3.44 → 3.73 (8.34%) | 0.00 → 0.00 | 222 → 240 | 222 → 240 |
| load-20vu | search | 13.86 → 10.97 (-20.85%) | 21.63 → 15.75 (-27.20%) | 3.44 → 3.73 (8.34%) | 0.00 → 0.00 | 222 → 240 | 222 → 240 |
| load-20vu | sales | 7.99 → 9.16 (14.65%) | 14.30 → 12.51 (-12.48%) | 3.44 → 3.73 (8.34%) | 0.00 → 0.00 | 222 → 240 | 222 → 240 |
| load-20vu | reports | 454.13 → 66.50 (-85.36%) | 1058.69 → 90.43 (-91.46%) | 3.44 → 3.73 (8.34%) | 0.00 → 0.00 | 222 → 240 | 222 → 240 |
| stress | dashboard | 25.14 → 27.33 (8.68%) | 42.08 → 43.93 (4.39%) | 3.81 → 3.91 (2.69%) | 0.00 → 0.00 | 394 → 408 | 394 → 408 |
| stress | products | 5.12 → 3.38 (-33.93%) | 10.60 → 7.89 (-25.57%) | 3.81 → 3.91 (2.69%) | 0.00 → 0.00 | 394 → 408 | 394 → 408 |
| stress | search | 9.99 → 7.52 (-24.75%) | 20.08 → 14.13 (-29.63%) | 3.81 → 3.91 (2.69%) | 0.00 → 0.00 | 394 → 408 | 394 → 408 |
| stress | sales | 6.16 → 6.29 (2.06%) | 11.60 → 12.01 (3.55%) | 3.81 → 3.91 (2.69%) | 0.00 → 0.00 | 394 → 408 | 394 → 408 |
| stress | reports | 230.57 → 37.57 (-83.71%) | 323.99 → 54.66 (-83.13%) | 3.81 → 3.91 (2.69%) | 0.00 → 0.00 | 394 → 408 | 394 → 408 |
| spike | dashboard | 103.08 → 95.87 (-7.00%) | 108.91 → 44.43 (-59.20%) | 1.95 → 2.03 (4.31%) | 0.00 → 0.00 | 118 → 122 | 118 → 122 |
| spike | products | 6.03 → 5.50 (-8.78%) | 11.01 → 7.77 (-29.37%) | 1.95 → 2.03 (4.31%) | 0.00 → 0.00 | 118 → 122 | 118 → 122 |
| spike | search | 12.59 → 12.08 (-4.08%) | 21.79 → 15.02 (-31.07%) | 1.95 → 2.03 (4.31%) | 0.00 → 0.00 | 118 → 122 | 118 → 122 |
| spike | sales | 7.97 → 8.62 (8.05%) | 13.62 → 11.93 (-12.42%) | 1.95 → 2.03 (4.31%) | 0.00 → 0.00 | 118 → 122 | 118 → 122 |
| spike | reports | 244.21 → 40.09 (-83.58%) | 328.34 → 54.23 (-83.48%) | 1.95 → 2.03 (4.31%) | 0.00 → 0.00 | 118 → 122 | 118 → 122 |
| soak | dashboard | 28.55 → 47.41 (66.02%) | 45.25 → 59.24 (30.91%) | 1.84 → 1.94 (5.58%) | 0.00 → 0.00 | 554 → 590 | 554 → 590 |
| soak | products | 7.67 → 6.06 (-21.04%) | 11.85 → 9.91 (-16.37%) | 1.84 → 1.94 (5.58%) | 0.00 → 0.00 | 554 → 590 | 554 → 590 |
| soak | search | 15.04 → 14.80 (-1.53%) | 22.01 → 20.95 (-4.81%) | 1.84 → 1.94 (5.58%) | 0.00 → 0.00 | 554 → 590 | 554 → 590 |
| soak | sales | 9.58 → 13.65 (42.45%) | 13.67 → 19.05 (39.32%) | 1.84 → 1.94 (5.58%) | 0.00 → 0.00 | 554 → 590 | 554 → 590 |
| soak | reports | 366.36 → 67.60 (-81.55%) | 609.79 → 80.98 (-86.72%) | 1.84 → 1.94 (5.58%) | 0.00 → 0.00 | 554 → 590 | 554 → 590 |

## Resource Docker

Tabel menunjukkan sebelum → sesudah. Data seluruh container dan persentase perubahan tersedia pada [comparison.csv](../comparison.csv).

| Skenario | Container | CPU mean % | CPU peak % | RAM peak MiB | Net RX KiB/s | Net TX KiB/s | Disk baca KiB/s | Disk tulis KiB/s |
|---|---|---:|---:|---:|---:|---:|---:|---:|
| idle | db | 0.99 → 1.19 | 3.15 → 3.31 | 417.20 → 504.20 | 0.09 → 0.05 | 0.05 → 0.05 | 0.00 → 0.00 | 0.00 → 0.00 |
| smoke | db | 6.00 → 2.95 | 23.12 → 8.19 | 442.00 → 511.20 | 2.34 → 1.82 | 44.68 → 15.97 | 0.00 → 0.00 | 15.26 → 0.00 |
| baseline | app | 2.69 → 2.74 | 33.36 → 6.57 | 50.25 → 50.13 | 444.82 → 156.43 | 243.07 → 244.94 | 0.00 → 0.00 | 7.57 → 7.84 |
| baseline | db | 50.76 → 17.36 | 195.50 → 38.46 | 549.10 → 521.40 | 22.65 → 15.96 | 439.40 → 152.25 | 0.00 → 0.00 | 143.80 → 0.00 |
| baseline | phpmyadmin | 0.19 → 0.19 | 3.81 → 3.22 | 43.30 → 65.04 | 0.00 → 0.00 | 0.00 → 0.00 | 0.00 → 0.00 | 0.57 → 0.48 |
| load-5vu | db | 37.57 → 11.28 | 192.46 → 55.99 | 549.20 → 573.20 | 11.56 → 7.88 | 221.35 → 78.76 | 0.00 → 0.00 | 78.13 → 0.00 |
| load-10vu | db | 79.77 → 20.27 | 437.06 → 54.34 | 586.00 → 523.40 | 21.18 → 16.49 | 411.66 → 161.69 | 0.00 → 0.00 | 139.72 → 0.00 |
| load-20vu | db | 145.42 → 34.06 | 694.74 → 92.39 | 784.30 → 559.80 | 43.18 → 32.09 | 839.23 → 313.12 | 0.00 → 0.00 | 277.71 → 0.00 |
| stress | db | 103.47 → 28.75 | 354.95 → 58.06 | 793.20 → 573.30 | 48.83 → 34.13 | 947.84 → 331.84 | 0.00 → 0.00 | 313.07 → 0.00 |
| spike | db | 55.15 → 16.98 | 263.36 → 45.18 | 794.10 → 560.20 | 24.01 → 17.90 | 480.28 → 161.13 | 0.00 → 0.00 | 144.08 → 0.00 |
| soak | db | 72.77 → 21.07 | 534.80 → 59.39 | 794.30 → 574.10 | 23.04 → 16.65 | 450.97 → 156.89 | 0.00 → 0.00 | 152.49 → 0.00 |

## Waktu SQL

| Query | Avg sebelum ms | Avg sesudah ms | Median sebelum ms | Median sesudah ms | Δ median |
|---|---:|---:|---:|---:|---:|
| categories | 0.158 | 0.148 | 0.165 | 0.148 | -10.30% |
| product_options | 0.628 | 0.791 | 0.630 | 0.636 | 0.95% |
| customer_options | 0.397 | 0.346 | 0.411 | 0.329 | -19.95% |
| count_products | 0.942 | 0.953 | 0.934 | 0.952 | 1.93% |
| count_customers | 0.563 | 0.570 | 0.561 | 0.556 | -0.89% |
| count_sales | 3.931 | 4.277 | 3.865 | 4.225 | 9.31% |
| sum_sales | 8.761 | 9.588 | 8.706 | 9.089 | 4.40% |
| recent_sales | 0.203 | 0.240 | 0.209 | 0.238 | 13.88% |
| product_list | 0.509 | 0.503 | 0.504 | 0.499 | -0.99% |
| product_search | 4.319 | 2.970 | 4.314 | 2.970 | -31.15% |
| sales_list | 0.505 | 0.492 | 0.504 | 0.488 | -3.17% |
| daily_sales | 19.463 | 1.383 | 19.456 | 1.379 | -92.91% |
| top_products | 137.507 | 20.423 | 136.936 | 20.241 | -85.22% |

Nilai SQL berasal dari [pengukuran Phase 3](../results/phase3-20261226T090927Z/query-timing/) dan [pengukuran sesudah](../results/phase4/sql-after-20261226T100827Z/query-timing/). Query token revisi hanya ada setelah optimasi; sampelnya tersedia pada [timing token cache](../results/phase4/sql-after-20261226T100827Z/query-timing/category_revision.tsv).

Artefak retest terdapat pada [putaran pertama](../results/20261226T094032Z/) dan [pengulangan tiga skenario](../results/20261226T100841Z/). Semua skenario yang dipakai pada tabel selesai dengan exit code 0, error HTTP 0%, dan seluruh check lulus. COUNT akhir identik, dan [checksum lima tabel setelah seluruh pengujian](../results/phase4/dataset-checksums-after.tsv) cocok dengan [checksum snapshot](../results/phase4/dataset-checksums.tsv).
