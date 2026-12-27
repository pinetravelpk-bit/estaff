import { Redis } from 'ioredis';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { closeQueue } from '../src/server/queue';
import { newTenant } from './helpers';

/** Runs only when a Redis server is reachable: jobs go through BullMQ and a real worker. */
const redisUrl = process.env.REDIS_URL ?? 'redis://127.0.0.1:6379';
let redisUp = false;
try {
  const probe = new Redis(redisUrl, { lazyConnect: true, connectTimeout: 500, maxRetriesPerRequest: 0, retryStrategy: () => null });
  probe.on('error', () => {});
  await probe.connect();
  redisUp = (await probe.ping()) === 'PONG';
  probe.disconnect();
} catch {
  redisUp = false;
}

describe.skipIf(!redisUp)('BullMQ queue mode', () => {
  let worker: { close(): Promise<void> };

  beforeAll(async () => {
    process.env.QUEUE_MODE = 'bullmq';
    process.env.REDIS_URL = redisUrl;
    worker = (await import('../worker/index')).startWorker();
  });
  afterAll(async () => {
    await worker?.close();
    await closeQueue();
    process.env.QUEUE_MODE = 'inline';
  });

  const waitFor = async <T>(read: () => Promise<T>, done: (value: T) => boolean) => {
    for (let i = 0; i < 100; i++) {
      const value = await read();
      if (done(value)) return value;
      await new Promise((resolve) => setTimeout(resolve, 50));
    }
    throw new Error('Timed out waiting for the worker');
  };

  it('ingests knowledge and runs workflows in the worker', async () => {
    const { client } = await newTenant('Queued');
    const created = (await client.post('/knowledge/sources', { title: 'Queued doc', content: 'The warehouse opens at 8am on weekdays.' })).data;
    // The request returns before the job has run.
    expect(created.status).toBe('pending');
    const ready = await waitFor(
      async () => (await client.get('/knowledge/sources')).data[0],
      (source) => source.status === 'ready',
    );
    expect(ready.chunkCount).toBe(1);
    expect((await client.post('/knowledge/search', { query: 'warehouse opens' })).data[0].title).toBe('Queued doc');

    const workflow = (await client.post('/workflows', { name: 'Queued flow', action: 'create_task', template: 'Check {{input}}', requiresApproval: false })).data;
    const run = (await client.post(`/workflows/${workflow.id}/run`, { input: 'stock' }, { 'idempotency-key': 'q-1' })).data;
    expect(run.queued).toBe(true);
    await client.post(`/workflows/${workflow.id}/run`, { input: 'stock' }, { 'idempotency-key': 'q-1' });
    const tasks = await waitFor(
      async () => (await client.get('/tasks')).data,
      (list) => list.length > 0,
    );
    await new Promise((resolve) => setTimeout(resolve, 300));
    expect((await client.get('/tasks')).data).toHaveLength(1);
    expect(tasks[0]).toMatchObject({ status: 'pending', details: 'Check stock' });
  });
});
