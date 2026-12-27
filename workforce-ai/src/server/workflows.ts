import { and, desc, eq } from 'drizzle-orm';
import { audit } from './audit';
import { getDb, schema } from './db/client';
import { conflict, notFound } from './errors';
import { enqueue, registerJobHandler } from './queue';
import { createTask } from './tasks';

const { workflows, workflowRuns } = schema;

export const WORKFLOW_TRIGGERS = ['manual', 'lead.created'] as const;
export const WORKFLOW_ACTIONS = ['create_task', 'draft_followup'] as const;
export type WorkflowTrigger = (typeof WORKFLOW_TRIGGERS)[number];
export type WorkflowAction = (typeof WORKFLOW_ACTIONS)[number];

export type WorkflowInput = {
  name: string;
  trigger: WorkflowTrigger;
  action: WorkflowAction;
  template: string;
  requiresApproval: boolean;
};

export async function listWorkflows(orgId: string) {
  return getDb().select().from(workflows).where(eq(workflows.orgId, orgId)).orderBy(desc(workflows.createdAt));
}

export async function getWorkflow(orgId: string, workflowId: string) {
  const [workflow] = await getDb()
    .select()
    .from(workflows)
    .where(and(eq(workflows.orgId, orgId), eq(workflows.id, workflowId)))
    .limit(1);
  if (!workflow) throw notFound('Workflow not found');
  return workflow;
}

export async function createWorkflow(orgId: string, userId: string, input: WorkflowInput) {
  const [workflow] = await getDb()
    .insert(workflows)
    .values({
      orgId,
      ...input,
      // A draft message is never released without a person: approval cannot be switched off for drafts.
      requiresApproval: input.action === 'draft_followup' ? true : input.requiresApproval,
      createdBy: userId,
    })
    .returning();
  await audit(orgId, { type: 'user', userId }, 'workflow.created', { type: 'workflow', id: workflow.id, summary: workflow.name });
  return workflow;
}

export async function setWorkflowEnabled(orgId: string, userId: string, workflowId: string, enabled: boolean) {
  const workflow = await getWorkflow(orgId, workflowId);
  await getDb()
    .update(workflows)
    .set({ enabled, updatedAt: new Date() })
    .where(and(eq(workflows.orgId, orgId), eq(workflows.id, workflowId)));
  await audit(orgId, { type: 'user', userId }, enabled ? 'workflow.enabled' : 'workflow.disabled', { type: 'workflow', id: workflowId, summary: workflow.name });
}

export async function deleteWorkflow(orgId: string, userId: string, workflowId: string) {
  const workflow = await getWorkflow(orgId, workflowId);
  await getDb().delete(workflows).where(and(eq(workflows.orgId, orgId), eq(workflows.id, workflowId)));
  await audit(orgId, { type: 'user', userId }, 'workflow.deleted', { type: 'workflow', id: workflowId, summary: workflow.name });
}

export async function listRuns(orgId: string) {
  return getDb()
    .select({
      id: workflowRuns.id,
      workflowId: workflowRuns.workflowId,
      workflowName: workflows.name,
      trigger: workflowRuns.trigger,
      status: workflowRuns.status,
      taskId: workflowRuns.taskId,
      error: workflowRuns.error,
      createdAt: workflowRuns.createdAt,
    })
    .from(workflowRuns)
    .innerJoin(workflows, and(eq(workflows.id, workflowRuns.workflowId), eq(workflows.orgId, workflowRuns.orgId)))
    .where(eq(workflowRuns.orgId, orgId))
    .orderBy(desc(workflowRuns.createdAt))
    .limit(100);
}

/** Replaces {{input}}, {{lead.name}}… with values. Unknown placeholders are left visible, not guessed. */
export function renderTemplate(template: string, values: Record<string, string>) {
  return template.replace(/\{\{\s*([a-z_.]+)\s*\}\}/gi, (whole, key: string) => (key in values ? values[key] : whole));
}

/**
 * Executes one workflow run exactly once per idempotency key. The unique (org_id, idempotency_key)
 * row is the guard: a retried job, a duplicate enqueue or a double click finds the existing run
 * and does nothing more.
 */
export async function executeWorkflowRun(payload: { orgId: string; workflowId: string; idempotencyKey: string; trigger: string; input: Record<string, string> }) {
  const { orgId, workflowId, idempotencyKey } = payload;
  const db = getDb();
  return db.transaction(async (tx) => {
    const [workflow] = await tx
      .select()
      .from(workflows)
      .where(and(eq(workflows.orgId, orgId), eq(workflows.id, workflowId)))
      .limit(1);
    if (!workflow) return null; // deleted since it was queued

    const [run] = await tx
      .insert(workflowRuns)
      .values({ orgId, workflowId, idempotencyKey, trigger: payload.trigger, input: payload.input })
      .onConflictDoNothing({ target: [workflowRuns.orgId, workflowRuns.idempotencyKey] })
      .returning();
    if (!run) {
      const [existing] = await tx
        .select()
        .from(workflowRuns)
        .where(and(eq(workflowRuns.orgId, orgId), eq(workflowRuns.idempotencyKey, idempotencyKey)))
        .limit(1);
      return existing ?? null;
    }

    const details = renderTemplate(workflow.template, payload.input);
    const task = await createTask(tx, {
      orgId,
      kind: workflow.action === 'draft_followup' ? 'workflow_draft' : 'workflow_task',
      title: workflow.action === 'draft_followup' ? `Draft follow-up: ${workflow.name}` : workflow.name,
      details,
      status: workflow.requiresApproval ? 'awaiting_approval' : 'pending',
      workflowRunId: run.id,
    });
    const [finished] = await tx
      .update(workflowRuns)
      .set({ status: 'completed', taskId: task.id, finishedAt: new Date() })
      .where(eq(workflowRuns.id, run.id))
      .returning();
    await audit(orgId, { type: 'system' }, 'workflow.run', { type: 'workflow', id: workflowId, summary: workflow.name }, tx);
    return finished;
  });
}

registerJobHandler('workflow.run', async (payload) => {
  await executeWorkflowRun(payload);
});

export async function runWorkflowManually(orgId: string, userId: string, workflowId: string, input: string, requestKey: string) {
  const workflow = await getWorkflow(orgId, workflowId);
  if (!workflow.enabled) throw conflict('This workflow is disabled. Enable it to run it.');
  const idempotencyKey = `manual:${workflowId}:${requestKey}`;
  await audit(orgId, { type: 'user', userId }, 'workflow.run_requested', { type: 'workflow', id: workflowId, summary: workflow.name });
  const mode = await enqueue('workflow.run', { orgId, workflowId, idempotencyKey, trigger: 'manual', input: { input } }, idempotencyKey);
  const [run] = await getDb()
    .select()
    .from(workflowRuns)
    .where(and(eq(workflowRuns.orgId, orgId), eq(workflowRuns.idempotencyKey, idempotencyKey)))
    .limit(1);
  return { queued: mode.mode === 'bullmq' && !run, run: run ?? null };
}

/** Called when something happens (e.g. a lead is created). eventKey makes each (event, workflow) pair run once. */
export async function triggerWorkflows(orgId: string, trigger: WorkflowTrigger, eventKey: string, input: Record<string, string>) {
  const matching = await getDb()
    .select({ id: workflows.id })
    .from(workflows)
    .where(and(eq(workflows.orgId, orgId), eq(workflows.trigger, trigger), eq(workflows.enabled, true)));
  for (const workflow of matching) {
    const idempotencyKey = `${eventKey}:wf:${workflow.id}`;
    await enqueue('workflow.run', { orgId, workflowId: workflow.id, idempotencyKey, trigger, input }, idempotencyKey);
  }
}
