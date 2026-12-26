import fs from 'node:fs';
import path from 'node:path';

const [root, evidence] = process.argv.slice(2);
const scenarios = ['smoke', 'baseline', 'load-5vu', 'load-10vu', 'load-20vu', 'stress', 'spike', 'soak'];
const features = ['dashboard', 'products', 'search', 'sales', 'reports'];
const base = path.join(root, 'baseline');
const fmt = n => Number.isFinite(n) ? n.toFixed(2) : '—';
const read = file => fs.readFileSync(file, 'utf8').trim();
const status = Object.fromEntries(read(path.join(base, 'logs/status.tsv')).split('\n').map(line => line.split('\t')));
const results = new Map(scenarios.map(name => {
  const file = path.join(base, name + '-summary.json');
  return [name, fs.existsSync(file) ? JSON.parse(read(file)).metrics : null];
}));
const rows = [];
const endpointRows = [];
for (const [name, metrics] of results) {
  if (!metrics) {
    rows.push('| ' + name + ' | — | — | — | — | — | — | ' + (status[name] ?? '—') + ' |');
    continue;
  }
  const { http_req_duration: duration, http_reqs: requests, http_req_failed: failed, checks } = metrics;
  rows.push(`| ${name} | ${fmt(duration.avg)} | ${fmt(duration['p(95)'])} | ${fmt(requests.rate)} | ${fmt(failed.value * 100)} | ${requests.count} | ${checks.passes}/${checks.passes + checks.fails} | ${status[name]} |`);
  for (const feature of features) {
    const d = metrics[feature + '_duration'];
    const r = metrics[feature + '_requests'];
    const errors = metrics[feature + '_errors'];
    const ok = metrics[feature + '_successful'];
    if (!d || !r) continue;
    endpointRows.push(`| ${name} | ${feature} | ${fmt(d.avg)} | ${fmt(d['p(95)'])} | ${fmt(r.rate)} | ${fmt(errors.value * 100)} | ${r.count} | ${ok.count}/${r.count} |`);
  }
}
const resource = [];
for (const scenario of ['idle', ...scenarios]) {
  const file = path.join(root, 'profiling', scenario + '.csv');
  if (!fs.existsSync(file)) continue;
  const lines = read(file).split('\n').slice(1).map(line => line.split(','));
  for (const name of new Set(lines.map(row => row[1]))) {
    const byTime = new Map();
    for (const row of lines.filter(row => row[1] === name)) {
      if (!byTime.has(row[0]) || Number(row[11]) > 0) byTime.set(row[0], row);
    }
    const unique = [...byTime.values()];
    const max = i => Math.max(...unique.map(row => Number(row[i])));
    const avg = i => unique.reduce((sum, row) => sum + Number(row[i]), 0) / unique.length;
    const intervals = unique.filter(row => Number(row[11]) > 0);
    const rate = i => intervals.length
      ? intervals.reduce((sum, row) => sum + Number(row[i]) * Number(row[11]), 0) / intervals.reduce((sum, row) => sum + Number(row[11]), 0) / 1024
      : NaN;
    resource.push(`| ${scenario} | ${name} | ${unique.length} | ${fmt(avg(2))} | ${fmt(max(2))} | ${fmt(max(3) / 1048576)} | ${fmt(rate(12))} / ${fmt(rate(13))} | ${fmt(rate(14))} / ${fmt(rate(15))} | ${max(10)} |`);
  }
}

const metrics = results.get('baseline');
const ranked = features.map(name => [name, metrics?.[name + '_duration']?.['p(95)']]).filter(([, n]) => Number.isFinite(n)).sort((a, b) => b[1] - a[1]);
const blocks = ranked.map(([name, value]) => `  ${name.padEnd(10)} ${'█'.repeat(Math.max(1, Math.round(value / ranked[0][1] * 32)))}  ${fmt(value)} ms`);
console.log(`## Hasil k6

Error agregat memakai \`http_req_failed\`. Error per fitur mencakup HTTP selain 200 atau penanda konten yang gagal. Throughput dihitung k6 dengan penyebut waktu eksekusi skenario, dalam req/s. Exit 0 menandakan skenario selesai dengan threshold yang berlaku.

| Skenario | Avg ms | p95 ms | req/s | Error HTTP % | Request | Check lulus | Exit |
|---|---:|---:|---:|---:|---:|---:|---:|
${rows.join('\n')}

### Hasil per fitur

| Skenario | Fitur | Avg ms | p95 ms | req/s | Error fitur % | Request | Check lulus |
|---|---|---:|---:|---:|---:|---:|---:|
${endpointRows.join('\n')}

### Grafik p95 baseline per fitur

\`\`\`text
${blocks.join('\n')}
\`\`\`

${ranked.length ? `Endpoint dengan p95 baseline tertinggi adalah **${ranked[0][0]}** (${fmt(ranked[0][1])} ms).` : 'Grafik menunggu ringkasan baseline.'}

## Resource profiling

CPU adalah persentase menurut Docker Stats. Memori dan jumlah proses memakai nilai puncak. Laju I/O adalah rata-rata berbobot interval dari perubahan counter per container. Satuan throughput I/O KiB/s. Docker Stats membulatkan counter sebelum konversi sehingga laju bersifat perkiraan.

| Skenario | Container | Sampel | CPU avg % | CPU maks % | RAM maks MiB | Net masuk/keluar | Disk baca/tulis | Proses maks |
|---|---|---:|---:|---:|---:|---:|---:|---:|
${resource.join('\n')}

[Ringkasan JSON dan log](../${base}/) · [CSV profiling](../${root}/profiling/) · [Bukti endpoint](../${evidence}/)`);
