# Phase 6 — Analisis, rekomendasi, dan bukti

## 10. Analisis sebelum dan sesudah

Laporan penjualan memberikan penurunan latency terbesar pada baseline. Rata-rata turun dari 241,46 menjadi 48,96 ms dan p95 turun dari 326,52 menjadi 54,38 ms. Perubahan konsisten dengan penurunan median SQL produk terlaris dan harian serta berkurangnya SELECT yang tidak dipakai oleh halaman laporan. CPU MySQL rata-rata pada baseline turun dari 50,76% menjadi 17,36% dan RAM puncak turun dari 549,10 MiB menjadi 521,40 MiB. Uji ini mengukur gabungan perubahan, sehingga tidak memisahkan kontribusi persis masing-masing indeks dan perubahan query terhadap HTTP.

Regresi atau pergeseran juga terlihat. Rata-rata dashboard naik dari 26,72 menjadi 31,51 ms dan rata-rata transaksi naik dari 7,78 menjadi 9,45 ms pada baseline, sementara p95 keduanya turun. CPU rata-rata aplikasi naik dari sekitar 2,69% menjadi 2,74%. Perubahan kecil pada host lokal membutuhkan beberapa pengulangan untuk menilai kestabilannya. Tabel lengkap dan CSV mencatat setiap kenaikan maupun penurunan.

Pada load 20 VU, p95 dashboard naik dari 63,77 menjadi 95,35 ms (+49,52%). Pada 10 VU, p95 transaksi naik dari 13,30 menjadi 19,84 ms (+49,14%). Median SQL COUNT sales naik 9,31%, SUM sales 4,40%, dan recent sales 13,88%. Pengukuran tersendiri tersebut menjadi kandidat investigasi; data ini belum mengisolasi penyebab kenaikan HTTP saat beban.

Seluruh p95 agregat skenario turun, dengan penurunan terbesar pada load 10 VU (-87,32%). Lihat [tabel per skenario dan endpoint](PHASE5_REPORT.md), [CSV perbandingan](../comparison.csv), [grafik p95 baseline per endpoint](../evidence/phase6/p95-endpoint.svg), dan [grafik p95 per skenario](../evidence/phase6/p95-skenario.svg).

### Bottleneck tersisa dan rekomendasi

| Prioritas | Temuan | Rekomendasi |
|---|---|---|
| Tinggi | Produk terlaris masih membaca 124.658 detail dan memeringkat 10.000 kelompok. | Uji ringkasan penjualan per produk pada dataset yang lebih besar. Jika dipilih, validasi konsistensi dan biaya pemeliharaan ringkasan saat transaksi. |
| Menengah | Dashboard masih menghitung beberapa COUNT dan total penjualan. | Profilkan ulang dashboard per SQL di bawah beban. Pertimbangkan strategi ringkasan hanya jika pengukuran berikutnya menunjukkan manfaat. |
| Menengah | Pencarian substring dengan kata kunci langka masih membaca 10.000 entri indeks. | Pertahankan semantik substring dan evaluasi pendekatan pencarian khusus hanya jika workload nyata memerlukan skalabilitas lebih tinggi. |
| Rendah | Cache kategori tetap membutuhkan satu pembacaan revisi per request produk. | Ukur rasio hit dan manfaatnya pada data kategori yang lebih besar sebelum memperluas cache. |

### Keterbatasan

Pengujian memakai satu host lokal, satu dataset sintetis dan satu putaran valid per kondisi. k6 dan layanan berbagi resource. Data HTTP terdiri dari lima GET dengan satu SKU. Uji POST fungsional dijalankan terpisah, sehingga hasil load tidak mengukur kapasitas tulis. Tiga skenario yang mengalami idle sleep diulang dan dicatat secara transparan. Perbandingan CPU, I/O, serta latency dipengaruhi kondisi buffer, beban host, jumlah request yang selesai, dan granularitas Docker Stats. Hasil stress hingga 40 VU menunjukkan perilaku dalam rentang tersebut dan belum menetapkan kapasitas maksimum.

## 11. Pemetaan bukti

| Bagian | Bukti | Jenis |
|---|---|---|
| 8.1 | EXPLAIN/ANALYZE pencarian, hasil parity untuk lima pola, waktu SQL | Output mentah dan visualisasi plan |
| 8.2 | Plan dan waktu laporan harian serta terlaris, SHOW INDEX dan SHOW CREATE TABLE | Output mentah dan visualisasi plan |
| 8.3 | General Log dengan thread dan rentang request, query count sebelum/sesudah | Output mentah dan visualisasi jumlah query |
| 8.4–8.5 | Uji cache cold/warm, TTL, invalidasi dan rollback transaksi | Log fungsional serta visualisasi |
| 9 | Script k6, log, summary JSON, CSV profiling, hash script, catatan idle sleep | Hasil pengukuran mentah |
| 10 | comparison.csv, tabel per skenario dan endpoint, grafik p95 | Tabel dan visualisasi hasil aktual |
| 11 | Tampilan dashboard, produk, pencarian, transaksi, dan laporan | Screenshot render Chrome dari respons HTML HTTP lokal yang tersimpan |

Screenshot halaman menggunakan respons yang ditangkap saat preflight retest. PNG terminal dibuat dari output pengujian yang tersimpan dan diberi label visualisasi. [Manifest bukti](../evidence/phase6/MANIFEST.tsv) menghubungkan setiap gambar dengan sumber datanya.
