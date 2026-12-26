# Analisis Bottleneck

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
