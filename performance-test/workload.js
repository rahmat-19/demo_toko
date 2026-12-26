import http from 'k6/http';
import { check, sleep } from 'k6';
import { Trend, Rate, Counter } from 'k6/metrics';

const endpoints = [
  ['dashboard', 'page=dashboard', '<h1>Dashboard</h1>'],
  ['products', 'page=products', '<h1>Data Produk</h1>'],
  ['search', 'page=products&q=GENP0000001', '<td>GENP0000001</td>'],
  ['sales', 'page=sales', '<h1>Transaksi Penjualan</h1>'],
  ['reports', 'page=reports', '<h1>Laporan Penjualan</h1>'],
];
const metrics = endpoints.map(([name]) => ({
  duration: new Trend(name + '_duration', true),
  errors: new Rate(name + '_errors'),
  requests: new Counter(name + '_requests'),
  successful: new Counter(name + '_successful'),
}));
export const settings = { summaryTrendStats: ['avg', 'p(95)'] };
export default function () {
  const base = (__ENV.BASE_URL || 'http://app').replace(/\/$/, '');
  endpoints.forEach(([name, query, marker], index) => {
    const response = http.get(base + '/index.php?' + query, {
      tags: { feature: name, name }, timeout: '10s', redirects: 0,
    });
    const ok = check(response, { [name + ' HTTP 200 dan konten']: r =>
      r.status === 200 && !!r.body && r.body.includes(marker)
    }, { feature: name });
    const metric = metrics[index];
    metric.duration.add(response.timings.duration);
    metric.errors.add(!ok);
    metric.requests.add(1);
    metric.successful.add(ok ? 1 : 0);
    sleep(1);
  });
}
