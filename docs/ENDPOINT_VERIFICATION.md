# Verifikasi Endpoint Phase 2

Pengujian pada 26 Desember 2026 memakai `http://localhost:8080` dari host. Rute dan penanda konten diperiksa terhadap `index.php`. Dari container k6, URL bawaan adalah `http://app`.

| Fitur | Rute GET | HTTP | Konten terverifikasi |
|---|---|---:|---|
| Dashboard | `/index.php?page=dashboard` | 200 | Judul Dashboard |
| Daftar produk | `/index.php?page=products` | 200 | Judul Data Produk |
| Pencarian produk | `/index.php?page=products&q=GENP0000001` | 200 | Sel tabel berisi SKU GENP0000001 |
| Daftar transaksi | `/index.php?page=sales` | 200 | Judul Transaksi Penjualan |
| Laporan penjualan | `/index.php?page=reports` | 200 | Judul Laporan Penjualan |

Respons HTML dan hasil pemeriksaan tersimpan di [evidence/phase2-20261226T080510Z](../evidence/phase2-20261226T080510Z/). API health mengembalikan `database=connected`.
