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

## 8.5 Integritas transaksi

| Kasus | Hasil terverifikasi |
|---|---|
| Stok cukup | Redirect sukses, stok berkurang satu, header dan detail masing-masing bertambah satu. ID produk, kuantitas, harga dan subtotal konsisten. |
| Stok kurang | Redirect menampilkan pesan stok tidak cukup. Stok dan jumlah header/detail tetap sama. |
| Gagal UPDATE setelah INSERT | CHECK sementara pada SKU uji menolak pengurangan stok. Rollback mengembalikan stok serta membatalkan kedua INSERT. CHECK dilepas setelah uji. |

Dua percobaan injeksi gagal saat menyiapkan alat uji. MySQL menolak pembuatan trigger oleh user aplikasi dengan binary logging aktif, lalu menolak CHECK yang merujuk kolom auto-increment. Uji akhir memakai CHECK pada SKU di skema terpisah. [Log fungsional](../results/phase4/functional.tsv) menyimpan hasil yang lulus.
