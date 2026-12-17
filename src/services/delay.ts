const MIN_LATENCY_MS = 300;
const MAX_LATENCY_MS = 700;

/** Simulates network latency (300–700 ms by default). Removed when services call a real API in Stage 2. */
export function delay(minMs = MIN_LATENCY_MS, maxMs = MAX_LATENCY_MS): Promise<void> {
  const ms = minMs + Math.random() * (maxMs - minMs);
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/** The share of writes that fail on purpose: VITE_SIMULATE_FAILURE_RATE, clamped to 0–1 (default 0). */
export function failureRate(raw: string | undefined = import.meta.env.VITE_SIMULATE_FAILURE_RATE): number {
  const rate = Number(raw ?? 0);
  return Number.isFinite(rate) ? Math.min(1, Math.max(0, rate)) : 0;
}

/**
 * Latency for writes, plus optional failure simulation, so rollback can be tried by hand:
 * `VITE_SIMULATE_FAILURE_RATE=0.5 npm run dev`. Reads never fail on purpose.
 */
export async function simulateWrite(rate = failureRate()): Promise<void> {
  await delay();
  if (Math.random() < rate) {
    throw new Error('Simulated network error');
  }
}
