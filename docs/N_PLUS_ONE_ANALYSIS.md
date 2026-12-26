# Analisis N+1

Pengujian dilakukan tanpa container k6 aktif. Nilai awal `general_log=0` dan `log_output=FILE` disimpan. Pengaturan sementara memakai `TABLE` dan `ON`. Untuk setiap GET, dua timestamp server membatasi jendela satu request. Thread unik dipilih dari SELECT kategori pertama, lalu semua event SELECT pada thread tersebut diperiksa. Health check `SELECT 1` dan koneksi administratif berada di luar thread target.

```sql
SET GLOBAL log_output = 'TABLE';
SET GLOBAL general_log = 'ON';
-- Gunakan batas waktu dan thread aktual pada file SQL per fitur.
SELECT event_time, thread_id, command_type, argument
FROM mysql.general_log
WHERE event_time BETWEEN :start AND :end AND thread_id = :thread_id
  AND command_type IN ('Query', 'Prepare', 'Execute')
ORDER BY event_time;
```

Event `Prepare` dipertahankan untuk audit. Hitungan memakai satu event `Execute` per eksekusi native PDO dan `Query` jika ada. Percobaan pertama mencari kategori pada event `Query` saja dan gagal mengatribusi koneksi. Konfigurasi dipulihkan, lalu run final memakai event `Execute` juga untuk identifikasi. Konfigurasi akhir terverifikasi kembali ke `0 / FILE`. Riwayat log dipertahankan.

| Fitur | Total query per request | Query berulang | Pola query | N+1 | Bukti |
|---|---:|---:|---|---|---|
| dashboard | 8 | 0 | 3 SELECT bersama + 5 SELECT fitur | NOT FOUND | [Thread 9945](../results/phase3-20261226T090927Z/general-log/dashboard.tsv) |
| products | 4 | 0 | 3 SELECT bersama + 1 SELECT fitur | NOT FOUND | [Thread 9950](../results/phase3-20261226T090927Z/general-log/products.tsv) |
| search | 4 | 0 | 3 SELECT bersama + 1 SELECT fitur | NOT FOUND | [Thread 9955](../results/phase3-20261226T090927Z/general-log/search.tsv) |
| sales | 4 | 0 | 3 SELECT bersama + 1 SELECT fitur | NOT FOUND | [Thread 9960](../results/phase3-20261226T090927Z/general-log/sales.tsv) |
| reports | 5 | 0 | 3 SELECT bersama + 2 SELECT fitur | NOT FOUND | [Thread 9965](../results/phase3-20261226T090927Z/general-log/reports.tsv) |

Loop template pada `index.php:16,18–22` membaca data yang sudah tersedia atau mengiterasi hasil eksekusi yang sudah dilakukan. Produk dan transaksi menerima relasi melalui JOIN. Lookup 10.000 kali pada operator nested loop laporan adalah kerja internal satu statement MySQL. Tiga prefetch pada baris 13 berulang antarre­quest dengan jumlah tetap. Pola N+1 aplikasi tidak tampak pada kelima GET terukur.

[Bukti visual General Log dan hitungan per request](../evidence/phase3-20261226T090927Z/7.3-n-plus-one/) serta [konfigurasi sebelum dan sesudah](../results/phase3-20261226T090927Z/general-log/).
