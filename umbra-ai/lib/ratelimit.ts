import "server-only";

/**
 * In-memory sliding-window rate limiter. Keys are opaque (user id or a hash
 * of the client IP); nothing is persisted and the map is pruned continuously.
 * For several instances behind a load balancer, put a shared limiter (e.g. at
 * the proxy) in front: see docs/DEPLOY.md.
 */
const buckets = new Map<string, number[]>();

export function rateLimit(key: string, limit: number, windowMs: number) {
  const now = Date.now();
  const arr = (buckets.get(key) || []).filter((t) => now - t < windowMs);
  const ok = arr.length < limit;
  if (ok) arr.push(now);
  buckets.set(key, arr);
  const resetMs = arr.length ? windowMs - (now - arr[0]) : 0;
  return { ok, remaining: Math.max(0, limit - arr.length), resetMs };
}

export function peekRate(key: string, limit: number, windowMs: number) {
  const now = Date.now();
  const arr = (buckets.get(key) || []).filter((t) => now - t < windowMs);
  return { remaining: Math.max(0, limit - arr.length) };
}

export function clearRate(prefix: string) {
  for (const k of buckets.keys()) if (k.startsWith(prefix)) buckets.delete(k);
}

const sweep = setInterval(() => {
  const now = Date.now();
  for (const [k, arr] of buckets) {
    const keep = arr.filter((t) => now - t < 60 * 60 * 1000);
    if (keep.length) buckets.set(k, keep);
    else buckets.delete(k);
  }
}, 5 * 60 * 1000);
sweep.unref?.();
