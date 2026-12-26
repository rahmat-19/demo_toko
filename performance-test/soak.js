export { default } from './workload.js';
import { settings } from './workload.js';
export const options = { ...settings, vus: 10, duration: '5m' };
