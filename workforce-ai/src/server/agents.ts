import { and, desc, eq, ne, sql } from 'drizzle-orm';
import { z } from 'zod';
import { audit } from './audit';
import { getDb, schema, type Tx } from './db/client';
import { conflict, notFound } from './errors';
import { planOf } from './plans';
import { defaultInstructions, templateById } from './templates';

export const TOOL_IDS = ['capture_lead', 'request_appointment', 'request_handover'] as const;
export type ToolId = (typeof TOOL_IDS)[number];

const toolSetting = z.object({
  enabled: z.boolean().default(false),
  /** auto: run immediately. required: create an approval task for a person. */
  approval: z.enum(['auto', 'required']).default('required'),
});

/** The full, schema-validated configuration stored in every agent version. */
export const agentConfigSchema = z.object({
  name: z.string().trim().min(1, 'Name is required').max(80),
  department: z.string().trim().min(1).max(60),
  description: z.string().trim().min(1).max(1500),
  instructions: z.string().trim().min(1, 'Instructions are required').max(6000),
  language: z.string().trim().min(1).max(40).default('English'),
  tone: z.enum(['professional', 'friendly', 'concise']).default('professional'),
  knowledgeScope: z
    .object({ mode: z.enum(['all', 'selected']).default('all'), sourceIds: z.array(z.string().uuid()).max(200).default([]) })
    .default({ mode: 'all', sourceIds: [] }),
  tools: z
    .object({
      capture_lead: toolSetting.default({ enabled: false, approval: 'required' }),
      request_appointment: toolSetting.default({ enabled: false, approval: 'required' }),
      request_handover: toolSetting.default({ enabled: false, approval: 'auto' }),
    })
    .default({
      capture_lead: { enabled: false, approval: 'required' },
      request_appointment: { enabled: false, approval: 'required' },
      request_handover: { enabled: false, approval: 'auto' },
    }),
  handoverMessage: z.string().trim().max(300).default('I have asked a team member to take over. They will reply here.'),
});

export type AgentConfig = z.infer<typeof agentConfigSchema>;
export const agentConfigPatchSchema = agentConfigSchema.partial();

const { agents, agentVersions } = schema;

export async function listAgents(orgId: string) {
  return getDb()
    .select({
      id: agents.id,
      templateId: agents.templateId,
      name: agents.name,
      department: agents.department,
      status: agents.status,
      currentVersionId: agents.currentVersionId,
      publishedVersionId: agents.publishedVersionId,
      createdAt: agents.createdAt,
      updatedAt: agents.updatedAt,
    })
    .from(agents)
    .where(and(eq(agents.orgId, orgId), ne(agents.status, 'archived')))
    .orderBy(desc(agents.createdAt));
}

async function loadVersion(orgId: string, versionId: string | null, tx: Tx = getDb()) {
  if (!versionId) return null;
  const [row] = await tx
    .select()
    .from(agentVersions)
    .where(and(eq(agentVersions.orgId, orgId), eq(agentVersions.id, versionId)))
    .limit(1);
  return row ? { ...row, config: agentConfigSchema.parse(row.config) } : null;
}

export async function getAgent(orgId: string, agentId: string, tx: Tx = getDb()) {
  const [agent] = await tx
    .select()
    .from(agents)
    .where(and(eq(agents.orgId, orgId), eq(agents.id, agentId)))
    .limit(1);
  if (!agent) throw notFound('Employee not found');
  const current = await loadVersion(orgId, agent.currentVersionId, tx);
  if (!current) throw notFound('Employee configuration not found');
  const published = agent.publishedVersionId === agent.currentVersionId ? current : await loadVersion(orgId, agent.publishedVersionId, tx);
  return {
    ...agent,
    config: current.config,
    currentVersion: current.version,
    publishedVersion: published?.version ?? null,
    publishedConfig: published?.config ?? null,
    hasUnpublishedChanges: agent.publishedVersionId !== null && agent.publishedVersionId !== agent.currentVersionId,
  };
}

async function addVersion(tx: Tx, orgId: string, agentId: string, userId: string, config: AgentConfig, note: string) {
  const [{ next }] = await tx
    .select({ next: sql<number>`coalesce(max(${agentVersions.version}), 0) + 1` })
    .from(agentVersions)
    .where(eq(agentVersions.agentId, agentId));
  const [version] = await tx
    .insert(agentVersions)
    .values({ orgId, agentId, version: Number(next), config, note, createdBy: userId })
    .returning();
  return version;
}

export async function createAgent(
  orgId: string,
  userId: string,
  plan: string,
  input: { templateId?: string; name?: string },
) {
  const template = input.templateId ? templateById(input.templateId) : undefined;
  if (input.templateId && input.templateId !== 'custom' && !template) throw notFound('Template not found');
  const config = agentConfigSchema.parse({
    name: input.name || template?.name || 'Custom AI Employee',
    department: template?.department ?? 'Operations',
    description: template?.description ?? 'A custom AI employee.',
    instructions: template
      ? defaultInstructions(template)
      : 'Use only approved knowledge for business facts. If something is not covered, say so and offer a human follow-up.',
  });

  return getDb().transaction(async (tx) => {
    // Lock the organization row so two simultaneous creations cannot both pass the plan limit.
    await tx.execute(sql`select 1 from ${schema.organizations} where ${schema.organizations.id} = ${orgId} for update`);
    const [{ count }] = await tx
      .select({ count: sql<number>`count(*)` })
      .from(agents)
      .where(and(eq(agents.orgId, orgId), ne(agents.status, 'archived')));
    const limit = planOf(plan).employees;
    if (Number(count) >= limit) {
      throw conflict(
        `Your ${planOf(plan).name} plan allows ${limit} AI employee${limit === 1 ? '' : 's'}. Archive one or change the plan in Usage & plan.`,
        'plan_limit',
      );
    }
    const [agent] = await tx
      .insert(agents)
      .values({ orgId, templateId: template?.id ?? 'custom', name: config.name, department: config.department, createdBy: userId })
      .returning();
    const version = await addVersion(tx, orgId, agent.id, userId, config, 'Created');
    await tx.update(agents).set({ currentVersionId: version.id }).where(eq(agents.id, agent.id));
    await audit(orgId, { type: 'user', userId }, 'agent.created', { type: 'agent', id: agent.id, summary: config.name }, tx);
    return { ...agent, currentVersionId: version.id, config };
  });
}

/** Saving always creates a new immutable version. Live conversations keep using the published one. */
export async function updateAgentConfig(orgId: string, userId: string, agentId: string, patch: Partial<AgentConfig>, note = '') {
  return getDb().transaction(async (tx) => {
    const agent = await getAgent(orgId, agentId, tx);
    if (agent.status === 'archived') throw conflict('This employee is archived');
    const config = agentConfigSchema.parse({ ...agent.config, ...patch });
    if (config.knowledgeScope.mode === 'selected' && config.knowledgeScope.sourceIds.length) {
      const owned = await tx
        .select({ id: schema.knowledgeSources.id })
        .from(schema.knowledgeSources)
        .where(eq(schema.knowledgeSources.orgId, orgId));
      const ownedIds = new Set(owned.map((row) => row.id));
      // Silently dropping unknown ids would hide a mistake; another tenant's ids are simply "not found".
      if (config.knowledgeScope.sourceIds.some((id) => !ownedIds.has(id))) throw notFound('Knowledge source not found');
    }
    const version = await addVersion(tx, orgId, agentId, userId, config, note || 'Edited');
    await tx
      .update(agents)
      .set({ name: config.name, department: config.department, currentVersionId: version.id, updatedAt: new Date() })
      .where(and(eq(agents.orgId, orgId), eq(agents.id, agentId)));
    await audit(orgId, { type: 'user', userId }, 'agent.updated', { type: 'agent', id: agentId, summary: `${config.name} v${version.version}` }, tx);
    return version;
  });
}

/** Activate (or publish changes): pin the latest saved version for live conversations. */
export async function deployAgent(orgId: string, userId: string, agentId: string) {
  return getDb().transaction(async (tx) => {
    const agent = await getAgent(orgId, agentId, tx);
    if (agent.status === 'archived') throw conflict('This employee is archived');
    await tx
      .update(agents)
      .set({ status: 'active', publishedVersionId: agent.currentVersionId, updatedAt: new Date() })
      .where(and(eq(agents.orgId, orgId), eq(agents.id, agentId)));
    await audit(orgId, { type: 'user', userId }, 'agent.deployed', { type: 'agent', id: agentId, summary: `${agent.name} v${agent.currentVersion}` }, tx);
  });
}

export async function setAgentStatus(orgId: string, userId: string, agentId: string, status: 'paused' | 'archived') {
  return getDb().transaction(async (tx) => {
    const agent = await getAgent(orgId, agentId, tx);
    if (agent.status === 'archived') throw conflict('This employee is archived');
    if (status === 'paused' && agent.status !== 'active') throw conflict('Only an active employee can be paused');
    await tx
      .update(agents)
      .set({ status, updatedAt: new Date() })
      .where(and(eq(agents.orgId, orgId), eq(agents.id, agentId)));
    await audit(orgId, { type: 'user', userId }, `agent.${status}`, { type: 'agent', id: agentId, summary: agent.name }, tx);
  });
}

export async function listVersions(orgId: string, agentId: string) {
  await getAgent(orgId, agentId);
  const rows = await getDb()
    .select({
      id: agentVersions.id,
      version: agentVersions.version,
      note: agentVersions.note,
      createdAt: agentVersions.createdAt,
      createdByName: schema.users.name,
    })
    .from(agentVersions)
    .leftJoin(schema.users, eq(schema.users.id, agentVersions.createdBy))
    .where(and(eq(agentVersions.orgId, orgId), eq(agentVersions.agentId, agentId)))
    .orderBy(desc(agentVersions.version));
  return rows;
}

/** Rollback copies an earlier version forward as a new version, so history is never rewritten. */
export async function rollbackAgent(orgId: string, userId: string, agentId: string, versionId: string) {
  return getDb().transaction(async (tx) => {
    const agent = await getAgent(orgId, agentId, tx);
    if (agent.status === 'archived') throw conflict('This employee is archived');
    const target = await loadVersion(orgId, versionId, tx);
    if (!target || target.agentId !== agentId) throw notFound('Version not found');
    const version = await addVersion(tx, orgId, agentId, userId, target.config, `Rollback to v${target.version}`);
    const live = agent.status === 'active';
    await tx
      .update(agents)
      .set({
        name: target.config.name,
        department: target.config.department,
        currentVersionId: version.id,
        ...(live ? { publishedVersionId: version.id } : {}),
        updatedAt: new Date(),
      })
      .where(and(eq(agents.orgId, orgId), eq(agents.id, agentId)));
    await audit(orgId, { type: 'user', userId }, 'agent.rolled_back', { type: 'agent', id: agentId, summary: `${agent.name} to v${target.version}` }, tx);
    return { version: version.version, published: live };
  });
}

/** Configuration used for a chat: sandbox uses the latest saved version, live uses the pinned one. */
export async function resolveChatConfig(orgId: string, agentId: string, mode: 'sandbox' | 'live') {
  const agent = await getAgent(orgId, agentId);
  if (agent.status === 'archived') throw conflict('This employee is archived');
  if (mode === 'sandbox') return { agent, config: agent.config, versionId: agent.currentVersionId! };
  if (agent.status !== 'active' || !agent.publishedConfig || !agent.publishedVersionId) {
    throw conflict(
      agent.status === 'paused'
        ? 'This employee is paused. Resume it to accept live conversations.'
        : 'Activate this employee before starting a live conversation. You can still test it in the sandbox.',
      'agent_not_active',
    );
  }
  return { agent, config: agent.publishedConfig, versionId: agent.publishedVersionId };
}
