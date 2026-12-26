export { default } from './workload.js';
import { settings } from './workload.js';
export const options = { ...settings, startVUs: 5, stages: [
  { duration: '15s', target: 5 }, { duration: '1s', target: 20 },
  { duration: '20s', target: 20 }, { duration: '5s', target: 5 },
  { duration: '15s', target: 5 },
] };
