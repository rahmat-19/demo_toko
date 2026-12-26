export { default } from './workload.js';
import { settings } from './workload.js';
export const options = {
  ...settings,
  stages: [10, 20, 30, 40, 0].map(target => ({ duration: '20s', target })),
  thresholds: {
    http_req_failed: [{ threshold: 'rate<0.10', abortOnFail: true, delayAbortEval: '20s' }],
    http_req_duration: [{ threshold: 'p(95)<5000', abortOnFail: true, delayAbortEval: '20s' }],
    checks: [{ threshold: 'rate>0.90', abortOnFail: true, delayAbortEval: '20s' }],
  },
};
