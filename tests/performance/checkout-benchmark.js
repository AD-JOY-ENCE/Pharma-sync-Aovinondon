import http from 'k6/http';
import { check, sleep } from 'k6';

// QA3 Performance Benchmark: 5-item POS checkout < 300ms p95, barcode lookup < 50ms
export const options = {
  vus: 10,
  duration: '30s',
  thresholds: {
    'http_req_duration{endpoint:barcode}': ['p(95)<50'],
    'http_req_duration{endpoint:checkout}': ['p(95)<300'],
  },
};

const BASE_URL = __ENV.BRANCH_URL || 'http://localhost:8081';

export default function () {
  const lookup = http.get(`${BASE_URL}/api/v1/medicines/barcode/8901234560001`, {
    tags: { endpoint: 'barcode' },
  });
  check(lookup, { 'barcode lookup 200': (r) => r.status === 200 });

  const payload = JSON.stringify({
    idempotencyKey: `K6-${__VU}-${__ITER}-${Date.now()}`,
    cashierId: 'USER-PHARM-1',
    discountAmount: 0,
    paymentMethod: 'CASH',
    items: [
      { medicineId: 'MED-001', unit: 'STRIP', quantity: 1 },
      { medicineId: 'MED-002', unit: 'STRIP', quantity: 1 },
      { medicineId: 'MED-003', unit: 'TABLET', quantity: 10 },
      { medicineId: 'MED-004', unit: 'STRIP', quantity: 1 },
      { medicineId: 'MED-005', unit: 'BOX', quantity: 1 }
    ]
  });

  const checkout = http.post(`${BASE_URL}/api/v1/pos/checkout`, payload, {
    headers: { 'Content-Type': 'application/json' },
    tags: { endpoint: 'checkout' },
  });
  check(checkout, { 'checkout 200/201': (r) => r.status === 200 || r.status === 201 });
  sleep(0.2);
}
