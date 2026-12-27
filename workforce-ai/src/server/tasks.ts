import { and, desc, eq, inArray } from 'drizzle-orm';
import { TOOL_IDS, type ToolId } from './agents';
import { audit } from './audit';
import { getDb, schema, type Tx } from './db/client';
import { ApiError, conflict, notFound } from './errors';
import { executeTool } from './tools/registry';

const { tasks } = schema;

/**
 * Task states:
 *   awaiting_approval ─approve→ executing ─→ completed | failed      (tool_action, workflow_draft)
 *   awaiting_approval ─approve→ pending   ─→ completed | cancelled   (workflow_task: a to-do for staff)
 *   awaiting_approval ─reject→  rejected
 *   failed            ─retry→   executing ─→ completed | failed      (same idempotency key: no duplicates)
 */
export type TaskKind = 'tool_action' | 'workflow_task' | 'workflow_draft';
export const TASK_STATUSES = ['awaiting_approval', 'pending', 'executing', 'completed', 'failed', 'rejected', 'cancelled'] as const;

export async function createTask(
  tx: Tx,
  input: {
    orgId: string;
    kind: TaskKind;
    title: string;
    details?: string;
    payload?: Record<string, unknown>;
    status: 'awaiting_approval' | 'pending';
    agentId?: string | null;
    conversationId?: string | null;
    workflowRunId?: string | null;
  },
) {
  const [task] = await tx
    .insert(tasks)
    .values({
      orgId: input.orgId,
      kind: input.kind,
      title: input.title,
      details: input.details ?? '',
      payload: input.payload ?? {},
      status: input.status,
      agentId: input.agentId ?? null,
      conversationId: input.conversationId ?? null,
      workflowRunId: input.workflowRunId ?? null,
    })
    .returning();
  return task;
}

export async function listTasks(orgId: string) {
  return getDb()
    .select({
      id: tasks.id,
      kind: tasks.kind,
      title: tasks.title,
      details: tasks.details,
      status: tasks.status,
      result: tasks.result,
      conversationId: tasks.conversationId,
      decisionNote: tasks.decisionNote,
      decidedByName: schema.users.name,
      decidedAt: tasks.decidedAt,
      createdAt: tasks.createdAt,
    })
    .from(tasks)
    .leftJoin(schema.users, eq(schema.users.id, tasks.decidedBy))
    .where(eq(tasks.orgId, orgId))
    .orderBy(desc(tasks.createdAt))
    .limit(300);
}

export async function getTask(orgId: string, taskId: string) {
  const [task] = await getDb()
    .select()
    .from(tasks)
    .where(and(eq(tasks.orgId, orgId), eq(tasks.id, taskId)))
    .limit(1);
  if (!task) throw notFound('Task not found');
  return task;
}

async function finish(orgId: string, taskId: string, status: 'completed' | 'failed', result: Record<string, unknown>) {
  const [task] = await getDb()
    .update(tasks)
    .set({ status, result, updatedAt: new Date() })
    .where(and(eq(tasks.orgId, orgId), eq(tasks.id, taskId), eq(tasks.status, 'executing')))
    .returning();
  return task;
}

/** Runs an approved task. Only ever called after the task has been atomically moved to "executing". */
async function execute(orgId: string, userId: string, task: typeof tasks.$inferSelect, timezone: string) {
  if (task.kind === 'workflow_draft') {
    // No outbound channel (email, WhatsApp, SMS) is connected, so an approved draft is recorded, not sent.
    return finish(orgId, task.id, 'completed', {
      delivery: 'not_sent',
      note: 'Draft approved. No outbound channel is connected, so nothing was sent. Copy the text to send it yourself.',
    });
  }
  const payload = task.payload as { tool?: string; input?: unknown };
  try {
    if (!payload.tool || !(TOOL_IDS as readonly string[]).includes(payload.tool)) throw new Error('This task has no valid action to run.');
    const result = await executeTool(
      payload.tool as ToolId,
      {
        orgId,
        agentId: task.agentId,
        conversationId: task.conversationId,
        timezone,
        idempotencyKey: `task:${task.id}`,
        actor: { type: 'user', userId },
      },
      payload.input,
    );
    return finish(orgId, task.id, 'completed', { ref: result.ref, summary: result.summary, verified: true });
  } catch (error) {
    const message = error instanceof ApiError || error instanceof Error ? error.message : 'The action failed';
    return finish(orgId, task.id, 'failed', { error: message });
  }
}

export async function decideTask(
  orgId: string,
  userId: string,
  timezone: string,
  taskId: string,
  decision: 'approve' | 'reject' | 'retry' | 'complete' | 'cancel',
  note = '',
) {
  const current = await getTask(orgId, taskId);
  const db = getDb();
  const expected = { approve: ['awaiting_approval'], reject: ['awaiting_approval'], retry: ['failed'], complete: ['pending'], cancel: ['pending'] }[decision];
  const next =
    decision === 'approve'
      ? current.kind === 'workflow_task'
        ? 'pending'
        : 'executing'
      : decision === 'retry'
        ? 'executing'
        : { reject: 'rejected', complete: 'completed', cancel: 'cancelled' }[decision];

  // The expected status in the WHERE clause is the lock: of two simultaneous decisions, exactly one wins,
  // so an action can never run twice and a rejected task can never run at all.
  const [claimed] = await db
    .update(tasks)
    .set({
      status: next,
      updatedAt: new Date(),
      ...(decision === 'approve' || decision === 'reject' ? { decidedBy: userId, decidedAt: new Date(), decisionNote: note.slice(0, 500) } : {}),
    })
    .where(and(eq(tasks.orgId, orgId), eq(tasks.id, taskId), inArray(tasks.status, expected)))
    .returning();
  if (!claimed) {
    const past = { approve: 'approved', reject: 'rejected', retry: 'retried', complete: 'completed', cancel: 'cancelled' }[decision];
    throw conflict(`This task is ${current.status.replace('_', ' ')} and cannot be ${past}.`, 'invalid_transition');
  }
  const auditName = { approve: 'approved', reject: 'rejected', retry: 'retried', complete: 'marked_done', cancel: 'cancelled' }[decision];
  await audit(orgId, { type: 'user', userId }, `task.${auditName}`, { type: 'task', id: taskId, summary: current.title });

  if (next !== 'executing') return claimed;
  const finished = await execute(orgId, userId, claimed, timezone);
  if (finished) await audit(orgId, { type: 'system' }, `task.${finished.status}`, { type: 'task', id: taskId, summary: current.title });
  return finished ?? claimed;
}
