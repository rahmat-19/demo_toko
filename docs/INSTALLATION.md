# Instalasi dan Operasi

## Prasyarat

- Docker Engine/Desktop aktif dan Docker Compose v2
- Port host 8080 dan 8081 tersedia
- `make` untuk shortcut (opsional)

## Instalasi

```sh
cp .env.example .env
docker compose up -d --build
docker compose ps
```

Tunggu hingga `db`, `app`, dan `phpmyadmin` healthy. Aplikasi berada di http://localhost:8080 dan phpMyAdmin di http://localhost:8081. Login phpMyAdmin memakai `MYSQL_USER` dan `MYSQL_PASSWORD` dari `.env`.

## Dataset dan pemeriksaan

```sh
make seed
make validate
make smoke
docker compose --profile tools run --rm k6 run /performance-test/smoke.js
```

Seed dapat memerlukan beberapa menit. Script menolak berjalan bila database bukan kondisi awal. Smoke test memeriksa HTTP 200 untuk health, dashboard, produk, pencarian, pelanggan, transaksi, dan laporan. Mutasi produk/transaksi tidak diotomasi agar dataset baseline tidak berubah.

## Troubleshooting

- Log: `docker compose logs --tail=100 app db phpmyadmin`.
- Status: `docker compose ps`.
- Import SQL tidak diulang pada volume lama. Penghapusan volume untuk mulai dari nol akan menghapus seluruh data.
- Jika port bentrok, hentikan proses yang memakai 8080/8081.
