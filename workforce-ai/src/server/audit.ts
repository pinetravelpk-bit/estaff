import { desc, eq } from 'drizzle-orm';
import { getDb, schema, type Tx } from './db/client';

export type Actor = { type: 'user'; userId: string } | { type: 'agent'; agentId: string } | { type: 'system' };

export async function audit(
  orgId: string,
  actor: Actor,
  action: string,
  target: { type?: string; id?: string; summary?: string } = {},
  tx: Tx = getDb(),
) {
  await tx.insert(schema.auditLogs).values({
    orgId,
    actorId: actor.type === 'user' ? actor.userId : null,
    actorType: actor.type,
    action,
    targetType: target.type ?? '',
    targetId: target.id ?? (actor.type === 'agent' ? actor.agentId : ''),
    // Summaries are short labels (names, statuses). Message bodies and contact details are never logged here.
    summary: (target.summary ?? '').slice(0, 200),
  });
}

export async function listAudit(orgId: string, limit = 100) {
  const { auditLogs, users } = schema;
  return getDb()
    .select({
      id: auditLogs.id,
      action: auditLogs.action,
      actorType: auditLogs.actorType,
      actorName: users.name,
      targetType: auditLogs.targetType,
      summary: auditLogs.summary,
      createdAt: auditLogs.createdAt,
    })
    .from(auditLogs)
    .leftJoin(users, eq(users.id, auditLogs.actorId))
    .where(eq(auditLogs.orgId, orgId))
    .orderBy(desc(auditLogs.createdAt))
    .limit(limit);
}
