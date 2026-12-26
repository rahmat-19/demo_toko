export { default } from './workload.js';
import { settings } from './workload.js';
export const options = { ...settings, vus: 1, duration: '30s', thresholds: { checks: ['rate==1'] } };
