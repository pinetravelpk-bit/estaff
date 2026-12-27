import { afterAll, beforeEach } from 'vitest';
import { closeDb } from '../src/server/db/client';
import { resetRateLimits } from '../src/server/ratelimit';

// All test clients share one "IP", so start every test with empty rate-limit windows.
// The limiter itself is exercised in safety.test.ts.
beforeEach(() => resetRateLimits());
afterAll(() => closeDb());
