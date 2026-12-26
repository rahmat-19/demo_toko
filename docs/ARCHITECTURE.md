# Arsitektur Phase 1

Browser mengakses Apache/PHP melalui host port 8080. Aplikasi menggunakan PDO MySQL ke hostname service `db` pada jaringan internal Docker. phpMyAdmin mengakses service yang sama dan dipublikasikan pada host port 8081. MySQL tidak mempunyai mapping `ports`. Grafana k6 tersedia sebagai service profile `tools` dan mengakses aplikasi host melalui `host.docker.internal:8080`.

| Komponen | Tanggung jawab | Dependensi |
|---|---|---|
| `app` | UI, transaksi, laporan, JSON API | `db` sehat |
| `db` | MySQL 8.0 dan persistent data | volume `mysql_data` |
| `phpmyadmin` | administrasi database lokal | `db` sehat |
| `k6` | runner pengujian kinerja | aplikasi port 8080 |

## Keputusan teknis

- Image aplikasi berasal dari `php:8.3-apache`; `pdo_mysql` dipasang saat build.
- `config.php` mengambil variabel `DB_*`; Compose memakai hostname `db`.
- `database.sql` di-mount read-only ke `/docker-entrypoint-initdb.d/01-database.sql` dan hanya diproses ketika volume kosong.
- Healthcheck database memakai `mysqladmin ping`; aplikasi memakai API health yang menjalankan `SELECT 1`; phpMyAdmin diperiksa melalui HTTP.
- k6 memakai image resmi `grafana/k6:latest` dan profile agar tidak menjadi daemon.
- Query, indeks bawaan, N+1, UI, dan fitur aplikasi tetap dipertahankan tanpa optimasi.

`docker compose down` mempertahankan database. `docker compose down -v` menghapus data dan sengaja tidak dimasukkan ke Makefile.
