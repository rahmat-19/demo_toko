#!/bin/sh
set -eu
printf '%s\n' 'timestamp,container,cpu_pct,memory_bytes,memory_limit_bytes,memory_pct,net_rx_bytes,net_tx_bytes,block_read_bytes,block_write_bytes,pids,interval_s,net_rx_Bps,net_tx_Bps,block_read_Bps,block_write_Bps'
docker stats --format '{{.Name}}|{{.CPUPerc}}|{{.MemUsage}}|{{.MemPerc}}|{{.NetIO}}|{{.BlockIO}}|{{.PIDs}}' "$@" |
awk -F'|' '
function bytes(s, n,u) {
  n=s+0; u=s; sub(/^[[:space:]0-9.]+/, "", u); sub(/[[:space:]]+$/, "", u)
  return n*(u=="KiB"?1024:u=="MiB"?1048576:u=="GiB"?1073741824:u=="kB"?1000:u=="MB"?1000000:u=="GB"?1000000000:1)
}
function rate(now,old,dt) { return dt>0 && now>=old ? sprintf("%.2f",(now-old)/dt) : "" }
{ gsub(/\033\[[0-9;]*[A-Za-z]/, "") }
NF==7 && $7 ~ /^[0-9]+$/ && $3 ~ /B/ {
  if (ENVIRON["PROFILE_STOP"] != "" && (getline stop < ENVIRON["PROFILE_STOP"]) > 0) exit
  if (ENVIRON["PROFILE_STOP"] != "") close(ENVIRON["PROFILE_STOP"])
  cmd="date -u +%s"; cmd | getline t; close(cmd)
  name=$1; gsub(/%/,"",$2); gsub(/%/,"",$4)
  split($3,m,"/"); split($5,n,"/"); split($6,b,"/")
  rx=bytes(n[1]); tx=bytes(n[2]); rd=bytes(b[1]); wr=bytes(b[2])
  dt=(name in last ? t-last[name] : 0)
  printf "%s,%s,%s,%.0f,%.0f,%s,%.0f,%.0f,%.0f,%.0f,%s,%s,%s,%s,%s,%s\n", t,name,$2,bytes(m[1]),bytes(m[2]),$4,rx,tx,rd,wr,$7,(dt>0?dt:""),rate(rx,prx[name],dt),rate(tx,ptx[name],dt),rate(rd,prd[name],dt),rate(wr,pwr[name],dt)
  if (dt>0 || !(name in last)) {last[name]=t;prx[name]=rx;ptx[name]=tx;prd[name]=rd;pwr[name]=wr}
  fflush()
}'
