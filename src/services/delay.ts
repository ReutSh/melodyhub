const MIN_LATENCY_MS = 300;
const MAX_LATENCY_MS = 700;

/** Simulates network latency (300–700 ms by default). Removed when services call a real API in Stage 2. */
export function delay(minMs = MIN_LATENCY_MS, maxMs = MAX_LATENCY_MS): Promise<void> {
  const ms = minMs + Math.random() * (maxMs - minMs);
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}
