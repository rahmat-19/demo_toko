# Phase 4 — Optimasi aplikasi

Backup source dibuat sebelum penerapan migrasi dan tersimpan di `results/phase4-backup/project-before.tar.gz`. Snapshot dataset Phase 2 diverifikasi dengan SHA-256 dan diimpor ke skema uji `demo_toko_phase4_test`. Checksum kelima tabel utama pada skema uji sesaat setelah pemulihan identik dengan tabel benchmark. Pengujian yang menambah transaksi atau mengubah kategori memakai skema uji tersebut. Benchmark membaca dataset utama yang sudah cocok dengan snapshot.

## 8.1 Pencarian produk

Pencarian teks tetap memakai `LIKE` untuk nama dan SKU, urutan ID menurun, dan batas 200 hasil. Pencarian dengan kata kunci membaca indeks covering `idx_product_search` untuk memilih ID sebelum mengambil kolom produk dan kategori. Pencarian tanpa kata kunci memakai bentuk query sebelumnya. Wildcard awal tetap membutuhkan penelusuran indeks untuk substring yang jarang ditemukan.

## 8.2 Laporan penjualan

- Penjualan harian memakai kolom terhitung `sale_day` dan indeks `(status, sale_day DESC, total_amount)`. Predicate status, pengelompokan tanggal, serta agregasi dapat dikerjakan melalui indeks.
- Produk terlaris mengagregasi `sale_details` melalui indeks covering `(product_id, qty, subtotal)`. JOIN nama produk dijalankan terhadap sepuluh hasil agregasi. Pemeringkatan memakai ID produk sebagai penentu urutan saat kuantitas sama.
- Kolom tanggal terhitung mengikuti konfigurasi zona waktu MySQL pada deployment. Pastikan zona waktu sejalan dengan definisi tanggal bisnis sebelum mengulang pengujian di lingkungan lain.

## 8.3 N+1 dan prefetch

Phase 3 mencatat nol SELECT berulang dalam satu request. JOIN produk dan transaksi dipertahankan. Prefetch produk dan pelanggan dipindahkan ke halaman transaksi, tempat opsi formulir dirender. Kategori dibaca pada halaman produk, termasuk pencarian.

## 8.4 Cache kategori

Cache file disimpan di direktori temporer aplikasi dengan TTL 60 detik. Pembacaan revisi dilakukan pada setiap request halaman produk. Trigger MySQL mengganti token ketika kategori di-INSERT, UPDATE, atau DELETE. Cache lama gugur saat revisinya berbeda. Penulisan file memakai file sementara dan rename atomik.

Uji HTTP terisolasi membuktikan cold cache menulis payload, warm cache memakai payload yang sama, perubahan kategori mengganti revisi, dan cache kedaluwarsa diisi kembali. Uji kedaluwarsa memakai TTL satu detik untuk mempercepat pengujian. Satu sampel cold GET tercatat 3,928 ms dan warm GET 2,907 ms. Sampel ini membuktikan eksekusi kedua kondisi tanpa mengestimasi peningkatan latency cache secara umum.

Verifikasi lanjutan mengonfirmasi inode file tetap sama pada warm hit, serta INSERT dan DELETE terlihat pada request berikutnya setelah token berubah. Sampel verifikasi lanjutan mencatat cold GET 3,565 ms dan warm GET 3,000 ms. [Log verifikasi lanjutan](../results/phase4/functional-verified.tsv).

## 8.5 Integritas transaksi

| Kasus | Hasil terverifikasi |
|---|---|
| Stok cukup | Redirect sukses, stok berkurang satu, header dan detail masing-masing bertambah satu. ID produk, kuantitas, harga dan subtotal konsisten. |
| Stok kurang | Redirect menampilkan pesan stok tidak cukup. Stok dan jumlah header/detail tetap sama. |
| Gagal UPDATE setelah INSERT | CHECK sementara pada SKU uji menolak pengurangan stok. Rollback mengembalikan stok serta membatalkan kedua INSERT. CHECK dilepas setelah uji. |

Dua percobaan injeksi gagal saat menyiapkan alat uji. MySQL menolak pembuatan trigger oleh user aplikasi dengan binary logging aktif, lalu menolak CHECK yang merujuk kolom auto-increment. Uji akhir memakai CHECK pada SKU di skema terpisah. [Log fungsional](../results/phase4/functional.tsv) menyimpan hasil yang lulus.

## Bukti SQL sebelum dan sesudah

| Query prioritas | Median sebelum | Median sesudah | Temuan EXPLAIN ANALYZE |
|---|---:|---:|---|
| Pencarian SKU | 4,314 ms | 2,970 ms | Tetap membaca 10.000 entri, dengan covering scan dan lookup hanya untuk hasil. |
| Laporan harian | 19,456 ms | 1,379 ms | Bacaan aktual turun dari 50.000 menjadi 4.073 entri; agregasi berhenti setelah 30 grup. |
| Produk terlaris | 136,936 ms | 20,241 ms | Satu covering scan membaca 124.658 detail. Plan awal melakukan 10.000 lookup indeks detail; plan baru menambahkan hanya 10 lookup nama produk setelah agregasi. |

Kedua hasil laporan dan pola pencarian yang diuji memberikan hasil SQL identik pada dataset benchmark, dengan ID produk sebagai tie-breaker kuantitas untuk pembandingan laporan terlaris. Pembandingan pencarian mencakup SKU tepat, nama parsial, banyak hasil, wildcard, dan tanpa hasil.

| Endpoint | Query sebelum | Query sesudah, cache hangat | Query berulang sesudah |
|---|---:|---:|---:|
| Dashboard | 8 | 5 | 0 |
| Produk | 4 | 2 | 0 |
| Pencarian | 4 | 2 | 0 |
| Transaksi | 4 | 3 | 0 |
| Laporan | 5 | 2 | 0 |

Log sesudah memakai satu request ukur per rute setelah pemanasan. Event Prepare disimpan dan event Execute dihitung. General Log kembali ke konfigurasi awal. Lihat [bukti SQL sebelum](../results/phase3-20261226T090927Z/) dan [bukti SQL sesudah](../results/phase4/sql-after-20261226T100827Z/) untuk plan, timing, indeks, query count, dan hasil pembandingan.
