# Baseline Demo Toko

Pengujian dilakukan pada 26 Desember 2026 dengan stack Compose lokal pada MacBook Air model `MacBookAir10,1` (ARM64, 8 CPU logis, RAM 16 GiB). Docker Desktop 4.79.0 menyediakan 8 vCPU dan sekitar 7,75 GiB RAM. Versi yang terukur adalah Docker Engine 29.5.3, Compose 5.1.4, PHP 8.3.38, Apache 2.4.72, MySQL 8.0.46, dan k6 2.4.0. Ketiga layanan sehat pada preflight, dan API health mengonfirmasi koneksi PHP ke MySQL.

| Tabel | COUNT sebelum pengujian |
|---|---:|
| categories | 30 |
| products | 10.000 |
| customers | 5.000 |
| sales | 50.000 |
| sale_details | 124.658 |

Snapshot SQL konsisten tersedia sebagai `results/20261226T080510Z/baseline/dataset.sql.gz`. Untuk mengulang dataset yang persis sama, impor snapshot ke database baru yang terisolasi sebelum menjalankan pengujian. Gunakan arsip `source.tar.gz` di direktori yang sama dan cocokkan versi serta checksum pada `baseline/logs/`. Seeder asli memakai data acak sehingga seed ulang menghasilkan dataset berbeda.

Audit konfigurasi memeriksa rute dan SQL pada `index.php`, indeks bawaan pada `database.sql`, dan definisi layanan Compose. Laporan memakai dua agregasi, termasuk join dan agregasi detail penjualan. Pencarian memakai pola `LIKE '%…%'`. Build menyertakan OPcache sebagai komponen PHP bawaan. Konfigurasi Phase 2 memakai stack Phase 1, termasuk pengaturan cache bawaan runtime.

SHA-256 `index.php`, `config.php`, dan `seed_data.php` di container cocok dengan workspace. Pemeriksaan `information_schema.STATISTICS` menunjukkan 14 indeks, termasuk primary key dan indeks unik, sesuai definisi SQL asli.

| Image | Digest yang terukur |
|---|---|
| demo_toko-app | `sha256:cdfccdc89e0781c6a9c55b9c53ea9ff5a1db18cfff3af48f0a500421fb02cf2e` |
| mysql | `sha256:7dcddc01f13bab2f15cde676d44d01f61fc9f99fe7785e86196dfc07d358ae2b` |
| phpmyadmin | `sha256:f56eda31dc741a8e2e785ca74afc825e368f1f6dc4ee2f85e70e69c47de5f0c1` |
| grafana/k6 | `sha256:3d8e5c7f1d53ec59408c2ffbd9943602a0985ffcbd4a2430ec00f3ffca89796e` |

## Skenario

| Skenario | Konfigurasi |
|---|---|
| Idle | 20 detik tanpa k6 |
| Smoke | 1 VU, 30 detik |
| Baseline | 0–5 VU dalam 30 dtk, 5–10 VU dalam 60 dtk, 10–20 VU dalam 60 dtk, 20–0 VU dalam 30 dtk |
| Load | 5, 10, dan 20 VU, masing-masing 60 detik dalam eksekusi terpisah |
| Stress | Ramp 20 detik per target 10, 20, 30, 40, dan 0 VU, dengan penghentian pada ambang kegagalan HTTP 10%, kegagalan check 10%, atau p95 5.000 ms sejak detik ke-20 |
| Spike | 5 VU 15 dtk, naik ke 20 dalam 1 dtk, tahan 20 dtk, turun ke 5 dalam 5 dtk, tahan 15 dtk |
| Soak | 10 VU selama 5 menit |

Setiap VU menelusuri dashboard, produk, pencarian SKU, transaksi, dan laporan secara berurutan dengan think time satu detik per request. Baseline memakai threshold kegagalan HTTP <1%, p95 <2.000 ms, dan keberhasilan check konten >99%. k6 dapat menyelesaikan iterasi berjalan selama graceful stop. Dataset diuji melalui GET. Lima fitur dan penanda kontennya didokumentasikan di [Verifikasi Endpoint](ENDPOINT_VERIFICATION.md).

Percobaan awal tercatat di `results/baseline/` dan `results/profiling/`. Kode terminal pada output Docker Stats membuat CSV idle tidak terisi sebelum parser diperbaiki. Eksekusi ulang disimpan di `results/20261226T080510Z/`.

## Bukti

Lima PNG dirender oleh Chrome dari respons HTML live yang disimpan pada verifikasi endpoint. Bukti smoke dan baseline berupa log terminal serta JSON k6. Bukti Docker Stats idle dan aktif berupa CSV mentah. Untuk laporan yang mensyaratkan screenshot terminal, tangkap tampilan log `smoke.log`, `baseline.log`, dan cuplikan `idle.csv` serta `baseline.csv`.

[Grafik SVG p95 per fitur](../results/20261226T080510Z/baseline/p95-endpoint.svg) tersedia untuk disisipkan ke laporan tugas.

## Interpretasi awal

Laporan penjualan menjadi prioritas investigasi karena p95 paling tinggi di baseline. Selama baseline, CPU MySQL rata-rata 50,76% dengan puncak 195,50%, sedangkan CPU aplikasi rata-rata 2,69%. Nilai CPU Docker di atas 100% mencerminkan aktivitas lebih dari satu inti. Agregasi penjualan per hari dan agregasi detail per produk layak diperiksa pada Phase 3. Docker Stats mengukur aktivitas seluruh container, sehingga data ini belum dapat mengaitkan penggunaan CPU dengan query tertentu.

## Keterbatasan

Satu putaran per skenario pada satu host. k6, Docker dan layanan berbagi resource mesin. Seluruh skenario berjalan berurutan dengan kondisi yang dapat menghangatkan buffer MySQL. Pembuatan screenshot HTML berjalan di host pada periode smoke. Traffic terdiri dari lima rute GET dengan satu SKU dan jeda tetap. Angka I/O berasal dari counter Docker yang dibulatkan. Hasil pengukuran berlaku untuk dataset, runtime, dan urutan pengujian ini. Dokumen tugas terpisah tidak ditemukan di workspace, sehingga spesifikasi eksekusi mengikuti instruksi Phase 2 yang dilampirkan.

P95 agregat stress mencakup seluruh ramp dan memiliki distribusi beban berbeda dari load dengan VU tetap. Ambang penghentian stress menggunakan metrik kumulatif sehingga gangguan sesaat dapat tersamarkan. Satu eksekusi sampai 40 VU belum menetapkan kapasitas maksimum.

COUNT pascauji cocok pada kelima tabel dengan hasil preflight.

## Hasil k6

Error agregat memakai `http_req_failed`. Error per fitur mencakup HTTP selain 200 atau penanda konten yang gagal. Throughput dihitung k6 dengan penyebut waktu eksekusi skenario, dalam req/s. Exit 0 menandakan skenario selesai dengan threshold yang berlaku.

| Skenario | Avg ms | p95 ms | req/s | Error HTTP % | Request | Check lulus | Exit |
|---|---:|---:|---:|---:|---:|---:|---:|
| smoke | 61.46 | 227.83 | 0.94 | 0.00 | 30 | 30/30 | 0 |
| baseline | 58.82 | 266.25 | 8.94 | 0.00 | 1630 | 1630/1630 | 0 |
| load-5vu | 89.71 | 381.06 | 4.58 | 0.00 | 275 | 275/275 | 0 |
| load-10vu | 110.81 | 552.08 | 8.51 | 0.00 | 555 | 555/555 | 0 |
| load-20vu | 117.01 | 589.01 | 17.21 | 0.00 | 1110 | 1110/1110 | 0 |
| stress | 55.40 | 262.58 | 19.04 | 0.00 | 1970 | 1970/1970 | 0 |
| spike | 74.78 | 281.89 | 9.73 | 0.00 | 590 | 590/590 | 0 |
| soak | 85.44 | 433.96 | 9.18 | 0.00 | 2770 | 2770/2770 | 0 |

### Hasil per fitur

| Skenario | Fitur | Avg ms | p95 ms | req/s | Error fitur % | Request | Check lulus |
|---|---|---:|---:|---:|---:|---:|---:|
| smoke | dashboard | 36.07 | 45.48 | 0.19 | 0.00 | 6 | 6/6 |
| smoke | products | 8.31 | 10.59 | 0.19 | 0.00 | 6 | 6/6 |
| smoke | search | 17.25 | 19.75 | 0.19 | 0.00 | 6 | 6/6 |
| smoke | sales | 10.99 | 12.34 | 0.19 | 0.00 | 6 | 6/6 |
| smoke | reports | 234.68 | 279.42 | 0.19 | 0.00 | 6 | 6/6 |
| baseline | dashboard | 26.72 | 43.71 | 1.79 | 0.00 | 326 | 326/326 |
| baseline | products | 6.01 | 10.84 | 1.79 | 0.00 | 326 | 326/326 |
| baseline | search | 12.11 | 20.69 | 1.79 | 0.00 | 326 | 326/326 |
| baseline | sales | 7.78 | 13.12 | 1.79 | 0.00 | 326 | 326/326 |
| baseline | reports | 241.46 | 326.52 | 1.79 | 0.00 | 326 | 326/326 |
| load-5vu | dashboard | 36.66 | 48.36 | 0.92 | 0.00 | 55 | 55/55 |
| load-5vu | products | 9.81 | 17.42 | 0.92 | 0.00 | 55 | 55/55 |
| load-5vu | search | 18.48 | 25.43 | 0.92 | 0.00 | 55 | 55/55 |
| load-5vu | sales | 13.05 | 16.83 | 0.92 | 0.00 | 55 | 55/55 |
| load-5vu | reports | 370.54 | 404.49 | 0.92 | 0.00 | 55 | 55/55 |
| load-10vu | dashboard | 25.20 | 45.88 | 1.70 | 0.00 | 111 | 111/111 |
| load-10vu | products | 7.78 | 11.11 | 1.70 | 0.00 | 111 | 111/111 |
| load-10vu | search | 14.21 | 21.42 | 1.70 | 0.00 | 111 | 111/111 |
| load-10vu | sales | 8.82 | 13.30 | 1.70 | 0.00 | 111 | 111/111 |
| load-10vu | reports | 498.06 | 756.09 | 1.70 | 0.00 | 111 | 111/111 |
| load-20vu | dashboard | 102.02 | 63.77 | 3.44 | 0.00 | 222 | 222/222 |
| load-20vu | products | 7.06 | 11.31 | 3.44 | 0.00 | 222 | 222/222 |
| load-20vu | search | 13.86 | 21.63 | 3.44 | 0.00 | 222 | 222/222 |
| load-20vu | sales | 7.99 | 14.30 | 3.44 | 0.00 | 222 | 222/222 |
| load-20vu | reports | 454.13 | 1058.69 | 3.44 | 0.00 | 222 | 222/222 |
| stress | dashboard | 25.14 | 42.08 | 3.81 | 0.00 | 394 | 394/394 |
| stress | products | 5.12 | 10.60 | 3.81 | 0.00 | 394 | 394/394 |
| stress | search | 9.99 | 20.08 | 3.81 | 0.00 | 394 | 394/394 |
| stress | sales | 6.16 | 11.60 | 3.81 | 0.00 | 394 | 394/394 |
| stress | reports | 230.57 | 323.99 | 3.81 | 0.00 | 394 | 394/394 |
| spike | dashboard | 103.08 | 108.91 | 1.95 | 0.00 | 118 | 118/118 |
| spike | products | 6.03 | 11.01 | 1.95 | 0.00 | 118 | 118/118 |
| spike | search | 12.59 | 21.79 | 1.95 | 0.00 | 118 | 118/118 |
| spike | sales | 7.97 | 13.62 | 1.95 | 0.00 | 118 | 118/118 |
| spike | reports | 244.21 | 328.34 | 1.95 | 0.00 | 118 | 118/118 |
| soak | dashboard | 28.55 | 45.25 | 1.84 | 0.00 | 554 | 554/554 |
| soak | products | 7.67 | 11.85 | 1.84 | 0.00 | 554 | 554/554 |
| soak | search | 15.04 | 22.01 | 1.84 | 0.00 | 554 | 554/554 |
| soak | sales | 9.58 | 13.67 | 1.84 | 0.00 | 554 | 554/554 |
| soak | reports | 366.36 | 609.79 | 1.84 | 0.00 | 554 | 554/554 |

### Grafik p95 baseline per fitur

```text
  reports    ████████████████████████████████  326.52 ms
  dashboard  ████  43.71 ms
  search     ██  20.69 ms
  sales      █  13.12 ms
  products   █  10.84 ms
```

Endpoint dengan p95 baseline tertinggi adalah **reports** (326.52 ms).

## Resource profiling

CPU adalah persentase menurut Docker Stats. Memori dan jumlah proses memakai nilai puncak. Laju I/O adalah rata-rata berbobot interval dari perubahan counter per container. Satuan throughput I/O KiB/s. Docker Stats membulatkan counter sebelum konversi sehingga laju bersifat perkiraan.

| Skenario | Container | Sampel | CPU avg % | CPU maks % | RAM maks MiB | Net masuk/keluar | Disk baca/tulis | Proses maks |
|---|---|---:|---:|---:|---:|---:|---:|---:|
| idle | demo_toko-app-1 | 20 | 0.34 | 2.74 | 21.60 | 0.00 / 0.00 | 0.00 / 0.41 | 13 |
| idle | demo_toko-db-1 | 20 | 0.99 | 3.15 | 417.20 | 0.09 / 0.05 | 0.00 / 0.00 | 39 |
| idle | demo_toko-phpmyadmin-1 | 20 | 0.20 | 3.66 | 43.23 | 0.00 / 0.00 | 0.00 / 0.41 | 7 |
| smoke | demo_toko-app-1 | 33 | 0.63 | 3.75 | 21.64 | 45.78 / 24.41 | 0.00 / 1.01 | 7 |
| smoke | demo_toko-db-1 | 33 | 6.00 | 23.12 | 442.00 | 2.34 / 44.68 | 0.00 / 15.26 | 39 |
| smoke | demo_toko-phpmyadmin-1 | 33 | 0.21 | 3.36 | 43.23 | 0.00 / 0.00 | 0.00 / 0.49 | 7 |
| baseline | demo_toko-app-1 | 183 | 2.69 | 33.36 | 50.25 | 444.82 / 243.07 | 0.00 / 7.57 | 26 |
| baseline | demo_toko-db-1 | 183 | 50.76 | 195.50 | 549.10 | 22.65 / 439.40 | 0.00 / 143.80 | 45 |
| baseline | demo_toko-phpmyadmin-1 | 183 | 0.19 | 3.81 | 43.30 | 0.00 / 0.00 | 0.00 / 0.57 | 7 |
| load-5vu | demo_toko-app-1 | 61 | 1.93 | 6.17 | 36.00 | 227.86 / 123.70 | 0.00 / 4.07 | 15 |
| load-5vu | demo_toko-db-1 | 61 | 37.57 | 192.46 | 549.20 | 11.56 / 221.35 | 0.00 / 78.13 | 45 |
| load-5vu | demo_toko-phpmyadmin-1 | 61 | 0.19 | 4.19 | 43.36 | 0.00 / 0.00 | 0.00 / 0.52 | 7 |
| load-10vu | demo_toko-app-1 | 66 | 2.60 | 6.50 | 35.65 | 420.67 / 229.87 | 0.00 / 6.61 | 16 |
| load-10vu | demo_toko-db-1 | 66 | 79.77 | 437.06 | 586.00 | 21.18 / 411.66 | 0.00 / 139.72 | 51 |
| load-10vu | demo_toko-phpmyadmin-1 | 66 | 0.23 | 4.43 | 43.40 | 0.00 / 0.00 | 0.00 / 0.50 | 7 |
| load-20vu | demo_toko-app-1 | 65 | 5.20 | 23.64 | 52.84 | 854.49 / 473.02 | 0.00 / 13.43 | 29 |
| load-20vu | demo_toko-db-1 | 65 | 145.42 | 694.74 | 784.30 | 43.18 / 839.23 | 0.00 / 277.71 | 51 |
| load-20vu | demo_toko-phpmyadmin-1 | 65 | 0.19 | 3.93 | 43.32 | 0.00 / 0.00 | 0.00 / 0.50 | 7 |
| stress | demo_toko-app-1 | 104 | 4.61 | 11.66 | 81.79 | 948.12 / 521.47 | 0.00 / 15.64 | 46 |
| stress | demo_toko-db-1 | 103 | 103.47 | 354.95 | 793.20 | 48.83 / 947.84 | 0.00 / 313.07 | 47 |
| stress | demo_toko-phpmyadmin-1 | 103 | 0.12 | 3.29 | 43.58 | 0.00 / 0.00 | 0.00 / 0.47 | 7 |
| spike | demo_toko-app-1 | 62 | 3.17 | 10.72 | 61.11 | 480.28 / 256.15 | 0.00 / 8.00 | 31 |
| spike | demo_toko-db-1 | 62 | 55.15 | 263.36 | 794.10 | 24.01 / 480.28 | 0.00 / 144.08 | 46 |
| spike | demo_toko-phpmyadmin-1 | 62 | 0.20 | 3.79 | 43.39 | 0.00 / 0.00 | 0.00 / 0.53 | 7 |
| soak | demo_toko-app-1 | 302 | 2.99 | 13.70 | 40.09 | 457.46 / 249.82 | 0.00 / 7.62 | 16 |
| soak | demo_toko-db-1 | 302 | 72.77 | 534.80 | 794.30 | 23.04 / 450.97 | 0.00 / 152.49 | 47 |
| soak | demo_toko-phpmyadmin-1 | 302 | 0.19 | 4.73 | 44.36 | 0.00 / 0.00 | 0.00 / 0.53 | 13 |

[Ringkasan JSON dan log](../results/20261226T080510Z/baseline/) · [CSV profiling](../results/20261226T080510Z/profiling/) · [Bukti endpoint](../evidence/phase2-20261226T080510Z/)
