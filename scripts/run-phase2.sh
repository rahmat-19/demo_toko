#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
stamp=$(date -u +%Y%m%dT%H%M%SZ)
root=results
if [ -e results/baseline ] || [ -e results/profiling ]; then root=results/$stamp; fi
ev=evidence/phase2-$stamp
mkdir -p "$root/baseline/logs" "$root/profiling" "$ev"
logs=$root/baseline/logs
printf 'Results: %s\nEvidence: %s\n' "$root" "$ev"
{
  date -u
  uname -smr
  sysctl hw.model hw.ncpu hw.memsize
  docker version
  docker compose version
  docker info --format 'Docker VM: {{.NCPU}} CPUs, {{.MemTotal}} bytes RAM, {{.Architecture}}'
  docker compose ps
  docker compose images
  docker compose exec -T app php -v
  docker compose exec -T app apache2 -v
  docker compose exec -T db mysql --version
  docker compose --profile tools run --rm k6 version
  curl -fsS 'http://localhost:8080/index.php?api=health'
  printf '\n'
  sh scripts/validate.sh
  shasum -a 256 index.php config.php database.sql seed_data.php compose.yaml Dockerfile performance-test/*.js
} > "$logs/environment.txt" 2>&1
printf '%s\n' 'feature|query|http|content' > "$ev/endpoints.txt"
while IFS='|' read -r name query marker; do
  code=$(curl -sS --max-time 15 -o "$ev/$name.html" -w '%{http_code}' "http://localhost:8080/index.php?$query")
  content=fail
  if rg -Fq "$marker" "$ev/$name.html"; then content=pass; fi
  printf '%s|%s|%s|%s\n' "$name" "$query" "$code" "$content" >> "$ev/endpoints.txt"
  [ "$code:$content" = 200:pass ]
done <<'ENDPOINTS'
dashboard|page=dashboard|<h1>Dashboard</h1>
products|page=products|<h1>Data Produk</h1>
search|page=products&q=GENP0000001|<td>GENP0000001</td>
sales|page=sales|<h1>Transaksi Penjualan</h1>
reports|page=reports|<h1>Laporan Penjualan</h1>
ENDPOINTS
docker compose exec -T db sh -ec 'MYSQL_PWD="$MYSQL_PASSWORD" exec mysqldump --single-transaction --no-tablespaces --set-gtid-purged=OFF -u "$MYSQL_USER" "$MYSQL_DATABASE"' 2>"$logs/dump.log" | gzip > "$root/baseline/dataset.sql.gz"
shasum -a 256 "$root/baseline/dataset.sql.gz" > "$logs/dataset.sha256"
profile_start() {
  stop="$logs/$1.stop"
  PROFILE_STOP="$stop" sh scripts/profiling.sh $(docker compose ps -q app db phpmyadmin) > "$root/profiling/$1.csv" 2>"$logs/$1-stats.log" &
  profiler=$!
}
profile_stop() {
  printf 'stop\n' > "$stop"
  wait "$profiler" || :
}
profile_start idle
sleep 20
profile_stop
run() {
  name=$1
  script=$2
  shift 2
  case " ${RETEST_SCENARIOS:-smoke baseline load-5vu load-10vu load-20vu stress spike soak} " in
    *" $name "*) ;;
    *) return 0 ;;
  esac
  printf 'Running %s\n' "$name"
  profile_start "$name"
  status=0
  subdir=${root#results}
  docker compose --profile tools run --rm "$@" k6 run --summary-export="/results$subdir/baseline/$name-summary.json" "/performance-test/$script.js" > "$logs/$name.log" 2>&1 || status=$?
  printf '%s\t%s\n' "$name" "$status" >> "$logs/status.tsv"
  profile_stop
}
run smoke smoke
run baseline baseline
run load-5vu load -e LOAD_VUS=5
run load-10vu load -e LOAD_VUS=10
run load-20vu load -e LOAD_VUS=20
run stress stress
run spike spike
run soak soak
sh scripts/validate.sh > "$logs/count-after.txt" 2>&1
