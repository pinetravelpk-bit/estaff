import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { APPOINTMENT_STATUSES, createAppointment, listAppointments, updateAppointmentStatus } from '../../appointments';
import { createLead, LEAD_STAGES, listLeads, updateLeadStage } from '../../crm';
import { createSource, deleteSource, getSource, listSources, MAX_SOURCE_CHARS, reindexSource, retrieve, updateSource } from '../../knowledge';
import { decideTask, listTasks } from '../../tasks';
import { createWorkflow, deleteWorkflow, listRuns, listWorkflows, runWorkflowManually, setWorkflowEnabled, WORKFLOW_ACTIONS, WORKFLOW_TRIGGERS } from '../../workflows';
import { badRequest } from '../../errors';
import { zonedTimeToUtc } from '../../time';
import { created, route } from '../router';

// ── Knowledge ───────────────────────────────────────────────────────────────

const visibility = z.enum(['internal', 'public']);
const content = z.string().trim().min(1, 'Add some content').max(MAX_SOURCE_CHARS, `Content is limited to ${MAX_SOURCE_CHARS.toLocaleString('en')} characters`);

route('GET', '/knowledge/sources', { permission: 'knowledge:read' }, ({ session }) => listSources(session.orgId));

route(
  'POST',
  '/knowledge/sources',
  { permission: 'knowledge:write', body: z.object({ title: z.string().trim().min(1, 'Give the source a title').max(150), content, kind: z.enum(['text', 'file']).default('text'), visibility: visibility.default('internal') }) },
  async ({ session, body }) => created(await createSource(session.orgId, session.userId, body)),
);

route('GET', '/knowledge/sources/:sourceId', { permission: 'knowledge:read' }, ({ session, params }) => getSource(session.orgId, params.sourceId));

route(
  'PATCH',
  '/knowledge/sources/:sourceId',
  { permission: 'knowledge:write', body: z.object({ title: z.string().trim().min(1).max(150).optional(), content: content.optional(), visibility: visibility.optional() }) },
  ({ session, params, body }) => updateSource(session.orgId, session.userId, params.sourceId, body),
);

route('POST', '/knowledge/sources/:sourceId/reindex', { permission: 'knowledge:write' }, ({ session, params }) =>
  reindexSource(session.orgId, session.userId, params.sourceId),
);

route('DELETE', '/knowledge/sources/:sourceId', { permission: 'knowledge:write' }, async ({ session, params }) => {
  await deleteSource(session.orgId, session.userId, params.sourceId);
  return { ok: true };
});

route('POST', '/knowledge/search', { permission: 'knowledge:read', body: z.object({ query: z.string().trim().min(1).max(500) }) }, async ({ session, body }) =>
  (await retrieve(session.orgId, body.query, { limit: 6 })).map((hit) => ({ sourceId: hit.sourceId, title: hit.title, ordinal: hit.ordinal, score: hit.score, excerpt: hit.content.slice(0, 400) })),
);

// ── Leads ───────────────────────────────────────────────────────────────────

route('GET', '/leads', { permission: 'crm:read' }, ({ session }) => listLeads(session.orgId));

route(
  'POST',
  '/leads',
  {
    permission: 'crm:write',
    body: z.object({
      name: z.string().trim().min(1, 'Name is required').max(120),
      email: z.union([z.literal(''), z.string().trim().email('Enter a valid email address').max(150)]).optional(),
      phone: z.string().trim().max(40).optional(),
      requirement: z.string().trim().max(2000).optional(),
      consent: z.boolean().optional(),
    }),
  },
  async ({ session, body, req }) => {
    const result = await createLead(session.orgId, { type: 'user', userId: session.userId }, {
      ...body,
      email: body.email || undefined,
      source: 'manual',
      idempotencyKey: req.headers.get('idempotency-key')?.slice(0, 100) || null,
    });
    return created({ lead: result.lead, contactWasExisting: result.contactWasExisting, replayed: result.replayed });
  },
);

route('PATCH', '/leads/:leadId', { permission: 'crm:write', body: z.object({ stage: z.enum(LEAD_STAGES) }) }, async ({ session, params, body }) => {
  await updateLeadStage(session.orgId, session.userId, params.leadId, body.stage);
  return { ok: true };
});

// ── Appointments ────────────────────────────────────────────────────────────

route('GET', '/appointments', { permission: 'appointments:read' }, ({ session }) => listAppointments(session.orgId));

route(
  'POST',
  '/appointments',
  {
    permission: 'appointments:write',
    body: z.object({
      title: z.string().trim().min(1, 'Title is required').max(150),
      person: z.string().trim().min(1, 'Who is it for?').max(120),
      // Either an absolute instant, or a wall-clock time ("2026-05-01T10:30") read in the organization's timezone.
      startsAt: z.string().datetime({ offset: true, message: 'Choose a valid date and time' }).optional(),
      localStart: z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/, 'Choose a valid date and time').optional(),
      durationMinutes: z.number().int().min(15).max(480).default(30),
      notes: z.string().trim().max(1000).optional(),
    }),
  },
  async ({ session, body, req }) => {
    const { startsAt, localStart, ...rest } = body;
    let start: Date;
    if (startsAt) start = new Date(startsAt);
    else if (localStart) {
      const [year, month, day, hour, minute] = localStart.split(/[-T:]/).map(Number);
      start = zonedTimeToUtc(year, month, day, hour, minute, session.timezone);
    } else throw badRequest('Choose a date and time');
    if (Number.isNaN(start.getTime())) throw badRequest('Choose a valid date and time');
    return created(
      await createAppointment(session.orgId, { type: 'user', userId: session.userId }, {
        ...rest,
        startsAt: start,
        timezone: session.timezone,
        source: 'manual',
        idempotencyKey: req.headers.get('idempotency-key')?.slice(0, 100) || null,
      }),
    );
  },
);

route(
  'PATCH',
  '/appointments/:appointmentId',
  { permission: 'appointments:write', body: z.object({ status: z.enum(APPOINTMENT_STATUSES) }) },
  ({ session, params, body }) => updateAppointmentStatus(session.orgId, session.userId, params.appointmentId, body.status),
);

// ── Tasks & approvals ───────────────────────────────────────────────────────

route('GET', '/tasks', { permission: 'tasks:read' }, ({ session }) => listTasks(session.orgId));

for (const decision of ['approve', 'reject', 'retry', 'complete', 'cancel'] as const) {
  route(
    'POST',
    `/tasks/:taskId/${decision}`,
    { permission: 'tasks:decide', body: z.object({ note: z.string().trim().max(500).optional() }) },
    ({ session, params, body }) => decideTask(session.orgId, session.userId, session.timezone, params.taskId, decision, body.note),
  );
}

// ── Workflows ───────────────────────────────────────────────────────────────

route('GET', '/workflows', { permission: 'workflows:read' }, ({ session }) => listWorkflows(session.orgId));
route('GET', '/workflow-runs', { permission: 'workflows:read' }, ({ session }) => listRuns(session.orgId));

route(
  'POST',
  '/workflows',
  {
    permission: 'workflows:write',
    body: z.object({
      name: z.string().trim().min(1, 'Name is required').max(120),
      trigger: z.enum(WORKFLOW_TRIGGERS).default('manual'),
      action: z.enum(WORKFLOW_ACTIONS),
      template: z.string().trim().min(1, 'Write the task or draft text').max(2000),
      requiresApproval: z.boolean().default(true),
    }),
  },
  async ({ session, body }) => created(await createWorkflow(session.orgId, session.userId, body)),
);

route('PATCH', '/workflows/:workflowId', { permission: 'workflows:write', body: z.object({ enabled: z.boolean() }) }, async ({ session, params, body }) => {
  await setWorkflowEnabled(session.orgId, session.userId, params.workflowId, body.enabled);
  return { ok: true };
});

route('DELETE', '/workflows/:workflowId', { permission: 'workflows:write' }, async ({ session, params }) => {
  await deleteWorkflow(session.orgId, session.userId, params.workflowId);
  return { ok: true };
});

route(
  'POST',
  '/workflows/:workflowId/run',
  { permission: 'workflows:run', body: z.object({ input: z.string().trim().max(2000).default('') }) },
  async ({ session, params, body, req }) =>
    created(
      await runWorkflowManually(session.orgId, session.userId, params.workflowId, body.input || 'Manual run', req.headers.get('idempotency-key')?.slice(0, 100) || randomUUID()),
    ),
);
