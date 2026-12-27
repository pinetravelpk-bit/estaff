/**
 * Background worker. Run with `npm run worker` when QUEUE_MODE=bullmq.
 * It executes the same job handlers the inline mode calls directly, with bounded retries
 * (configured where jobs are enqueued). Handlers are idempotent, so a retry is safe.
 */
import { Worker } from 'bullmq';
import '../src/server/knowledge'; // registers knowledge.ingest
import '../src/server/workflows'; // registers workflow.run
import { QUEUE_NAME, redisConnection, runJob, type JobName } from '../src/server/queue';

export function startWorker() {
  const worker = new Worker(QUEUE_NAME, async (job) => runJob(job.name as JobName, job.data), {
    connection: redisConnection(),
    concurrency: 4,
  });
  worker.on('failed', (job, error) => console.error(`[worker] ${job?.name} ${job?.id} failed (attempt ${job?.attemptsMade}): ${error.message}`));
  return worker;
}

const isMain = process.argv[1] && import.meta.url.endsWith(process.argv[1].split('/').pop()!);
if (isMain) {
  const worker = startWorker();
  console.log(`[worker] listening on queue "${QUEUE_NAME}"`);
  const stop = async () => {
    await worker.close();
    process.exit(0);
  };
  process.on('SIGTERM', stop);
  process.on('SIGINT', stop);
}
