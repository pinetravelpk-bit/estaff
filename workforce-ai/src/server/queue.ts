import { config } from './config';

/**
 * Background jobs. Two modes behind one interface:
 *  - inline: the job runs inside the caller (no Redis). Used for tests and the simplest local setup.
 *  - bullmq: the job is stored in Redis and executed by the worker process with bounded retries.
 * Handlers must be idempotent: a retried or duplicated job produces the same end state.
 */
export type JobName = 'knowledge.ingest' | 'workflow.run';
export type JobPayloads = {
  'knowledge.ingest': { orgId: string; sourceId: string };
  'workflow.run': { orgId: string; workflowId: string; idempotencyKey: string; trigger: string; input: Record<string, string> };
};

type Handler<N extends JobName> = (payload: JobPayloads[N]) => Promise<void>;
const handlers = new Map<JobName, Handler<any>>();

export function registerJobHandler<N extends JobName>(name: N, handler: Handler<N>) {
  handlers.set(name, handler);
}

export async function runJob<N extends JobName>(name: N, payload: JobPayloads[N]) {
  const handler = handlers.get(name);
  if (!handler) throw new Error(`No handler registered for job ${name}`);
  await handler(payload);
}

export const QUEUE_NAME = 'workforce-jobs';

const globalStore = globalThis as unknown as { __wfQueue?: import('bullmq').Queue };

export function redisConnection() {
  const url = new URL(config.redisUrl);
  return {
    host: url.hostname,
    port: Number(url.port || 6379),
    username: url.username || undefined,
    password: url.password || undefined,
    maxRetriesPerRequest: null,
  };
}

async function getQueue() {
  if (!globalStore.__wfQueue) {
    const { Queue } = await import('bullmq');
    globalStore.__wfQueue = new Queue(QUEUE_NAME, { connection: redisConnection() });
  }
  return globalStore.__wfQueue;
}

/**
 * @param jobId a stable id; BullMQ ignores a second job with the same id, which de-duplicates enqueues.
 */
export async function enqueue<N extends JobName>(name: N, payload: JobPayloads[N], jobId: string) {
  if (config.queueMode === 'inline') {
    await runJob(name, payload);
    return { mode: 'inline' as const };
  }
  const queue = await getQueue();
  await queue.add(name, payload, {
    jobId: jobId.replace(/:/g, '_'),
    attempts: 4,
    backoff: { type: 'exponential', delay: 2_000 },
    removeOnComplete: { age: 3_600, count: 1_000 },
    removeOnFail: { age: 7 * 86_400 },
  });
  return { mode: 'bullmq' as const };
}

export async function closeQueue() {
  await globalStore.__wfQueue?.close();
  globalStore.__wfQueue = undefined;
}
