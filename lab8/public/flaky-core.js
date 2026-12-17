// Shared failure model, used by the Node server and by the demo's service worker.
// About 30% of requests fail: half return HTTP 500 at once, half answer only after a long delay.
export const PRODUCTS = [
  { id: 1, name: 'Mechanical Keyboard', price: 74.5 },
  { id: 2, name: 'Webcam HD', price: 49.9 },
  { id: 3, name: 'USB-C Hub', price: 32.0 },
  { id: 4, name: 'Noise-cancelling Headset', price: 119.0 },
];
export function mulberry32(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
/** Decide what the server does with one request. */
export function decide(rand, failRate = 0.3, slowMs = 5000) {
  const r = rand();
  if (r < failRate / 2) return { kind: 'error', status: 500, delay: 30 };
  if (r < failRate) return { kind: 'slow', status: 200, delay: slowMs };
  return { kind: 'ok', status: 200, delay: 30 + Math.floor(rand() * 60) };
}
