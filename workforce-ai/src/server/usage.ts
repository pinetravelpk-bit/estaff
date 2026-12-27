import { and, eq, gte, sql } from 'drizzle-orm';
import { getDb, schema } from './db/client';
import { ApiError } from './errors';
import { planOf } from './plans';

const { usageEvents } = schema;

const monthStart = (now = new Date()) => new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));

export async function monthlyRequests(orgId: string): Promise<number> {
  const [row] = await getDb()
    .select({ count: sql<number>`count(*)` })
    .from(usageEvents)
    .where(and(eq(usageEvents.orgId, orgId), gte(usageEvents.createdAt, monthStart())));
  return Number(row.count);
}

/** Enforced on the server before any model work is done. */
export async function assertWithinBudget(orgId: string, plan: string) {
  const used = await monthlyRequests(orgId);
  const limit = planOf(plan).monthlyRequests;
  if (used >= limit) {
    throw new ApiError(429, 'usage_limit', `This month's ${limit.toLocaleString('en')} requests on the ${planOf(plan).name} plan are used up.`);
  }
}

/** Usage records are append-only: one row per AI request, never updated. */
export async function recordUsage(event: {
  orgId: string;
  agentId: string;
  channel: string;
  provider: string;
  model: string;
  inputChars: number;
  outputChars: number;
}) {
  await getDb().insert(usageEvents).values({ ...event, kind: 'chat' });
}

export async function usageSummary(orgId: string, plan: string) {
  const since = monthStart();
  const db = getDb();
  const byProvider = await db
    .select({
      provider: usageEvents.provider,
      model: usageEvents.model,
      channel: usageEvents.channel,
      requests: sql<number>`count(*)`,
      inputChars: sql<number>`coalesce(sum(${usageEvents.inputChars}), 0)`,
      outputChars: sql<number>`coalesce(sum(${usageEvents.outputChars}), 0)`,
    })
    .from(usageEvents)
    .where(and(eq(usageEvents.orgId, orgId), gte(usageEvents.createdAt, since)))
    .groupBy(usageEvents.provider, usageEvents.model, usageEvents.channel);
  const byAgent = await db
    .select({ agentId: usageEvents.agentId, name: schema.agents.name, requests: sql<number>`count(*)` })
    .from(usageEvents)
    .leftJoin(schema.agents, eq(schema.agents.id, usageEvents.agentId))
    .where(and(eq(usageEvents.orgId, orgId), gte(usageEvents.createdAt, since)))
    .groupBy(usageEvents.agentId, schema.agents.name);
  const rows = byProvider.map((row) => ({ ...row, requests: Number(row.requests), inputChars: Number(row.inputChars), outputChars: Number(row.outputChars) }));
  return {
    periodStart: since.toISOString(),
    used: rows.reduce((total, row) => total + row.requests, 0),
    limit: planOf(plan).monthlyRequests,
    byProvider: rows,
    byAgent: byAgent.map((row) => ({ ...row, requests: Number(row.requests) })),
  };
}
