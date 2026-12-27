import { config } from './config';
import { tooMany } from './errors';

/**
 * Fixed-window limiter kept in process memory. Adequate for a single web process; a multi-instance
 * deployment should move this to Redis (the queue already uses it) so limits are shared.
 */
const windows = new Map<string, { start: number; count: number }>();
const WINDOW_MS = 60_000;

export function rateLimit(key: string, max: number) {
  if (config.rateLimitDisabled) return;
  const now = Date.now();
  if (windows.size > 10_000) {
    for (const [k, v] of windows) if (now - v.start > WINDOW_MS) windows.delete(k);
  }
  let entry = windows.get(key);
  if (!entry || now - entry.start > WINDOW_MS) {
    entry = { start: now, count: 0 };
    windows.set(key, entry);
  }
  entry.count += 1;
  if (entry.count > max) throw tooMany();
}

export function resetRateLimits() {
  windows.clear();
}
