// One color per service (used in charts and badges). available = has a backend controller.
export const SERVICES = [
  { id: 1, name: 'Ideal Provider', color: '#4f46e5', available: true },
  { id: 2, name: 'CloudFlare', color: '#0e7490', available: true },
  { id: 3, name: 'Google Cloud', color: '#e11d48', available: true },
];

export const RESOURCES = [
  { key: 'database', label: 'Database' },
  { key: 'loadBalancer', label: 'Load balancer' },
  { key: 'blob', label: 'Blob storage' },
  { key: 'compute', label: 'Compute' },
];

export const METRICS = [
  { key: 'availabilityPercent', label: 'Availability', unit: '%' },
  { key: 'latencyMs', label: 'Latency', unit: 'ms' },
  { key: 'throughputPerSec', label: 'Throughput', unit: 'req/s' },
  { key: 'errorRatePercent', label: 'Error rate', unit: '%' },
  { key: 'carbonGramsPerHour', label: 'Carbon', unit: 'g CO2/h' },
];

export const PRIORITIES = ['Availability', 'Latency', 'Error', 'Throughput', 'Carbon'];

export const resourceLabel = (key) => RESOURCES.find((r) => r.key === key)?.label || key;