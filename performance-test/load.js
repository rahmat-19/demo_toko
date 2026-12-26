export { default } from './workload.js';
import { settings } from './workload.js';
const vus = Number(__ENV.LOAD_VUS || 5);
if (![5, 10, 20].includes(vus)) throw new Error('LOAD_VUS harus 5, 10, atau 20');
export const options = { ...settings, vus, duration: '1m' };
