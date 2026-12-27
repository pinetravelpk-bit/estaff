import { and, eq, gte, sql } from 'drizzle-orm';
import { listAudit } from './audit';
import { getDb, schema } from './db/client';
import { monthlyRequests } from './usage';

/** Every number here is a live count from this organization's own records. Nothing is estimated. */
export async function overview(orgId: string, options: { includeActivity: boolean }) {
  const db = getDb();
  const count = async (table: any, ...extra: any[]) => {
    const [row] = await db
      .select({ count: sql<number>`count(*)` })
      .from(table)
      .where(and(eq(table.orgId, orgId), ...extra));
    return Number(row.count);
  };
  const since = new Date(Date.now() - 30 * 86_400_000);
  const { agents, conversations, leads, appointments, tasks, knowledgeSources } = schema;
  const [employees, activeEmployees, sources, readySources, liveConversations, handovers, leadCount, requested, confirmed, awaitingApproval, completedTasks, failedTasks, requests] =
    await Promise.all([
      count(agents, sql`${agents.status} <> 'archived'`),
      count(agents, eq(agents.status, 'active')),
      count(knowledgeSources),
      count(knowledgeSources, eq(knowledgeSources.status, 'ready')),
      count(conversations, eq(conversations.channel, 'internal'), gte(conversations.createdAt, since)),
      count(conversations, eq(conversations.status, 'human')),
      count(leads, gte(leads.createdAt, since)),
      count(appointments, eq(appointments.status, 'requested')),
      count(appointments, eq(appointments.status, 'confirmed')),
      count(tasks, eq(tasks.status, 'awaiting_approval')),
      count(tasks, eq(tasks.status, 'completed'), gte(tasks.createdAt, since)),
      count(tasks, eq(tasks.status, 'failed'), gte(tasks.createdAt, since)),
      monthlyRequests(orgId),
    ]);
  return {
    employees,
    activeEmployees,
    sources,
    readySources,
    liveConversations,
    handovers,
    leads: leadCount,
    appointmentsRequested: requested,
    appointmentsConfirmed: confirmed,
    awaitingApproval,
    completedTasks,
    failedTasks,
    requestsThisMonth: requests,
    activity: options.includeActivity ? (await listAudit(orgId, 12)) : [],
  };
}
