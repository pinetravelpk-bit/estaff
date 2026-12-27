import { sql } from 'drizzle-orm';
import {
  boolean,
  foreignKey,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  text,
  timestamp,
  unique,
  uniqueIndex,
  uuid,
  vector,
} from 'drizzle-orm/pg-core';

/**
 * Every tenant-owned table carries org_id. Child tables reference their parent with a
 * composite (org_id, id) foreign key, so a row can never point at another tenant's record
 * even if application code makes a mistake.
 */

export const EMBEDDING_DIM = 768;

const id = () => uuid('id').primaryKey().defaultRandom();
const createdAt = () => timestamp('created_at', { withTimezone: true }).notNull().defaultNow();
const updatedAt = () => timestamp('updated_at', { withTimezone: true }).notNull().defaultNow();
const orgId = () =>
  uuid('org_id')
    .notNull()
    .references(() => organizations.id, { onDelete: 'cascade' });

// ── Core ────────────────────────────────────────────────────────────────────

export const organizations = pgTable('organizations', {
  id: id(),
  name: text('name').notNull(),
  plan: text('plan').notNull().default('starter'),
  timezone: text('timezone').notNull().default('Asia/Karachi'),
  createdAt: createdAt(),
});

export const users = pgTable('users', {
  id: id(),
  email: text('email').notNull().unique(),
  name: text('name').notNull(),
  passwordHash: text('password_hash').notNull(),
  createdAt: createdAt(),
});

export const memberships = pgTable(
  'memberships',
  {
    orgId: orgId(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    role: text('role').notNull(),
    createdAt: createdAt(),
  },
  (t) => [primaryKey({ columns: [t.orgId, t.userId] }), index('memberships_user_idx').on(t.userId)],
);

export const sessions = pgTable(
  'sessions',
  {
    tokenHash: text('token_hash').primaryKey(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    orgId: orgId(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    createdAt: createdAt(),
  },
  (t) => [index('sessions_user_idx').on(t.userId)],
);

export const invitations = pgTable(
  'invitations',
  {
    id: id(),
    orgId: orgId(),
    email: text('email').notNull(),
    role: text('role').notNull(),
    tokenHash: text('token_hash').notNull().unique(),
    invitedBy: uuid('invited_by').references(() => users.id, { onDelete: 'set null' }),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    acceptedAt: timestamp('accepted_at', { withTimezone: true }),
    revokedAt: timestamp('revoked_at', { withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [index('invitations_org_idx').on(t.orgId)],
);

// ── Agents ──────────────────────────────────────────────────────────────────

export const agents = pgTable(
  'agents',
  {
    id: id(),
    orgId: orgId(),
    templateId: text('template_id').notNull().default('custom'),
    name: text('name').notNull(),
    department: text('department').notNull(),
    status: text('status').notNull().default('draft'), // draft | active | paused | archived
    /** Latest saved configuration (used by the sandbox). */
    currentVersionId: uuid('current_version_id'),
    /** Configuration pinned at activation (used by live conversations). */
    publishedVersionId: uuid('published_version_id'),
    createdBy: uuid('created_by').references(() => users.id, { onDelete: 'set null' }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [unique('agents_org_id_uq').on(t.orgId, t.id), index('agents_org_idx').on(t.orgId)],
);

export const agentVersions = pgTable(
  'agent_versions',
  {
    id: id(),
    orgId: orgId(),
    agentId: uuid('agent_id').notNull(),
    version: integer('version').notNull(),
    config: jsonb('config').notNull(),
    note: text('note').notNull().default(''),
    createdBy: uuid('created_by').references(() => users.id, { onDelete: 'set null' }),
    createdAt: createdAt(),
  },
  (t) => [
    foreignKey({ columns: [t.orgId, t.agentId], foreignColumns: [agents.orgId, agents.id] }).onDelete('cascade'),
    unique('agent_versions_number_uq').on(t.agentId, t.version),
    unique('agent_versions_org_id_uq').on(t.orgId, t.id),
  ],
);

// ── Knowledge ───────────────────────────────────────────────────────────────

export const knowledgeSources = pgTable(
  'knowledge_sources',
  {
    id: id(),
    orgId: orgId(),
    title: text('title').notNull(),
    kind: text('kind').notNull().default('text'), // text | file
    visibility: text('visibility').notNull().default('internal'), // internal | public
    status: text('status').notNull().default('pending'), // pending | processing | ready | failed
    content: text('content').notNull(),
    contentHash: text('content_hash').notNull(),
    version: integer('version').notNull().default(1),
    chunkCount: integer('chunk_count').notNull().default(0),
    /** Number of chunks that contain instruction-like text (possible prompt injection). */
    flaggedChunks: integer('flagged_chunks').notNull().default(0),
    embeddingModel: text('embedding_model'),
    error: text('error'),
    createdBy: uuid('created_by').references(() => users.id, { onDelete: 'set null' }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [unique('knowledge_sources_org_id_uq').on(t.orgId, t.id), index('knowledge_sources_org_idx').on(t.orgId)],
);

export const knowledgeChunks = pgTable(
  'knowledge_chunks',
  {
    id: id(),
    orgId: orgId(),
    sourceId: uuid('source_id').notNull(),
    sourceVersion: integer('source_version').notNull(),
    ordinal: integer('ordinal').notNull(),
    content: text('content').notNull(),
    flagged: boolean('flagged').notNull().default(false),
    embeddingModel: text('embedding_model').notNull(),
    embedding: vector('embedding', { dimensions: EMBEDDING_DIM }).notNull(),
  },
  (t) => [
    foreignKey({
      columns: [t.orgId, t.sourceId],
      foreignColumns: [knowledgeSources.orgId, knowledgeSources.id],
    }).onDelete('cascade'),
    // Retrieval is an exact nearest-neighbour scan inside one tenant, so the tenant index is what matters.
    index('knowledge_chunks_org_source_idx').on(t.orgId, t.sourceId),
  ],
);

// ── CRM ─────────────────────────────────────────────────────────────────────

export const contacts = pgTable(
  'contacts',
  {
    id: id(),
    orgId: orgId(),
    name: text('name').notNull(),
    email: text('email').notNull().default(''),
    phone: text('phone').notNull().default(''),
    /** Normalised values used for de-duplication; null when not provided. */
    emailNorm: text('email_norm'),
    phoneNorm: text('phone_norm'),
    consent: boolean('consent').notNull().default(false),
    notes: text('notes').notNull().default(''),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    unique('contacts_org_id_uq').on(t.orgId, t.id),
    uniqueIndex('contacts_org_email_uq').on(t.orgId, t.emailNorm).where(sql`${t.emailNorm} is not null`),
    uniqueIndex('contacts_org_phone_uq').on(t.orgId, t.phoneNorm).where(sql`${t.phoneNorm} is not null`),
  ],
);

export const leads = pgTable(
  'leads',
  {
    id: id(),
    orgId: orgId(),
    contactId: uuid('contact_id').notNull(),
    requirement: text('requirement').notNull().default(''),
    stage: text('stage').notNull().default('new'), // new | qualified | contacted | won | lost
    source: text('source').notNull().default('manual'), // manual | chat
    conversationId: uuid('conversation_id'),
    idempotencyKey: text('idempotency_key'),
    createdBy: uuid('created_by').references(() => users.id, { onDelete: 'set null' }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    foreignKey({ columns: [t.orgId, t.contactId], foreignColumns: [contacts.orgId, contacts.id] }).onDelete('cascade'),
    index('leads_org_idx').on(t.orgId, t.createdAt),
    uniqueIndex('leads_org_idem_uq').on(t.orgId, t.idempotencyKey).where(sql`${t.idempotencyKey} is not null`),
  ],
);

// ── Conversations ───────────────────────────────────────────────────────────

export const conversations = pgTable(
  'conversations',
  {
    id: id(),
    orgId: orgId(),
    agentId: uuid('agent_id').notNull(),
    agentVersionId: uuid('agent_version_id').notNull(),
    channel: text('channel').notNull(), // sandbox | internal
    title: text('title').notNull(),
    status: text('status').notNull().default('open'), // open | human | closed
    assignedTo: uuid('assigned_to').references(() => users.id, { onDelete: 'set null' }),
    createdBy: uuid('created_by').references(() => users.id, { onDelete: 'set null' }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    foreignKey({ columns: [t.orgId, t.agentId], foreignColumns: [agents.orgId, agents.id] }).onDelete('cascade'),
    unique('conversations_org_id_uq').on(t.orgId, t.id),
    index('conversations_org_idx').on(t.orgId, t.updatedAt),
  ],
);

export const messages = pgTable(
  'messages',
  {
    id: id(),
    orgId: orgId(),
    conversationId: uuid('conversation_id').notNull(),
    seq: integer('seq').generatedAlwaysAsIdentity(),
    role: text('role').notNull(), // user | assistant | operator | system
    content: text('content').notNull(),
    /** assistant only: sources used for the answer */
    citations: jsonb('citations').notNull().default([]),
    /** assistant only: tool operations proposed and what actually happened */
    actions: jsonb('actions').notNull().default([]),
    mode: text('mode'),
    authorId: uuid('author_id').references(() => users.id, { onDelete: 'set null' }),
    createdAt: createdAt(),
  },
  (t) => [
    foreignKey({
      columns: [t.orgId, t.conversationId],
      foreignColumns: [conversations.orgId, conversations.id],
    }).onDelete('cascade'),
    index('messages_conversation_idx').on(t.orgId, t.conversationId, t.seq),
  ],
);

// ── Appointments ────────────────────────────────────────────────────────────

export const appointments = pgTable(
  'appointments',
  {
    id: id(),
    orgId: orgId(),
    title: text('title').notNull(),
    person: text('person').notNull(),
    contactId: uuid('contact_id'),
    startsAt: timestamp('starts_at', { withTimezone: true }).notNull(),
    endsAt: timestamp('ends_at', { withTimezone: true }).notNull(),
    timezone: text('timezone').notNull(),
    status: text('status').notNull().default('requested'), // requested | confirmed | cancelled | completed
    notes: text('notes').notNull().default(''),
    source: text('source').notNull().default('manual'), // manual | chat
    conversationId: uuid('conversation_id'),
    idempotencyKey: text('idempotency_key'),
    createdBy: uuid('created_by').references(() => users.id, { onDelete: 'set null' }),
    confirmedBy: uuid('confirmed_by').references(() => users.id, { onDelete: 'set null' }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    index('appointments_org_time_idx').on(t.orgId, t.startsAt),
    uniqueIndex('appointments_org_idem_uq').on(t.orgId, t.idempotencyKey).where(sql`${t.idempotencyKey} is not null`),
    // An exclusion constraint (see the custom migration) prevents overlapping active appointments per organization.
  ],
);

// ── Automation ──────────────────────────────────────────────────────────────

export const workflows = pgTable(
  'workflows',
  {
    id: id(),
    orgId: orgId(),
    name: text('name').notNull(),
    trigger: text('trigger').notNull().default('manual'), // manual | lead.created
    action: text('action').notNull(), // create_task | draft_followup
    template: text('template').notNull(),
    requiresApproval: boolean('requires_approval').notNull().default(true),
    enabled: boolean('enabled').notNull().default(true),
    createdBy: uuid('created_by').references(() => users.id, { onDelete: 'set null' }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [unique('workflows_org_id_uq').on(t.orgId, t.id), index('workflows_org_idx').on(t.orgId)],
);

export const workflowRuns = pgTable(
  'workflow_runs',
  {
    id: id(),
    orgId: orgId(),
    workflowId: uuid('workflow_id').notNull(),
    idempotencyKey: text('idempotency_key').notNull(),
    trigger: text('trigger').notNull(),
    input: jsonb('input').notNull().default({}),
    status: text('status').notNull().default('running'), // running | completed | failed
    taskId: uuid('task_id'),
    error: text('error'),
    createdAt: createdAt(),
    finishedAt: timestamp('finished_at', { withTimezone: true }),
  },
  (t) => [
    foreignKey({ columns: [t.orgId, t.workflowId], foreignColumns: [workflows.orgId, workflows.id] }).onDelete('cascade'),
    unique('workflow_runs_idem_uq').on(t.orgId, t.idempotencyKey),
  ],
);

export const tasks = pgTable(
  'tasks',
  {
    id: id(),
    orgId: orgId(),
    kind: text('kind').notNull(), // tool_action | workflow_task | workflow_draft
    title: text('title').notNull(),
    details: text('details').notNull().default(''),
    /** tool_action: { tool, input } proposed by an employee and waiting for a human decision */
    payload: jsonb('payload').notNull().default({}),
    status: text('status').notNull(),
    result: jsonb('result'),
    agentId: uuid('agent_id'),
    conversationId: uuid('conversation_id'),
    workflowRunId: uuid('workflow_run_id'),
    decidedBy: uuid('decided_by').references(() => users.id, { onDelete: 'set null' }),
    decidedAt: timestamp('decided_at', { withTimezone: true }),
    decisionNote: text('decision_note').notNull().default(''),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index('tasks_org_idx').on(t.orgId, t.status, t.createdAt)],
);

// ── Platform ────────────────────────────────────────────────────────────────

export const usageEvents = pgTable(
  'usage_events',
  {
    id: id(),
    orgId: orgId(),
    agentId: uuid('agent_id'),
    kind: text('kind').notNull(), // chat
    channel: text('channel').notNull(),
    provider: text('provider').notNull(),
    model: text('model').notNull().default(''),
    inputChars: integer('input_chars').notNull().default(0),
    outputChars: integer('output_chars').notNull().default(0),
    createdAt: createdAt(),
  },
  (t) => [index('usage_events_org_idx').on(t.orgId, t.createdAt)],
);

export const auditLogs = pgTable(
  'audit_logs',
  {
    id: id(),
    orgId: orgId(),
    actorId: uuid('actor_id').references(() => users.id, { onDelete: 'set null' }),
    /** 'user' for a signed-in member, 'agent' for an AI employee action, 'system' for jobs */
    actorType: text('actor_type').notNull().default('user'),
    action: text('action').notNull(),
    targetType: text('target_type').notNull().default(''),
    targetId: text('target_id').notNull().default(''),
    summary: text('summary').notNull().default(''),
    createdAt: createdAt(),
  },
  (t) => [index('audit_logs_org_idx').on(t.orgId, t.createdAt)],
);
