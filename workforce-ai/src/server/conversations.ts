import { and, asc, desc, eq, sql } from 'drizzle-orm';
import { audit, type Actor } from './audit';
import { getDb, schema } from './db/client';
import { conflict, notFound } from './errors';

const { conversations, messages, agents } = schema;

export type Citation = { sourceId: string; title: string; ordinal: number; score: number };
export type ActionOutcome = {
  tool: string;
  /** simulated: sandbox, nothing written. executed: done and verified. awaiting_approval: a person must decide. */
  outcome: 'simulated' | 'executed' | 'awaiting_approval' | 'failed';
  summary: string;
  ref?: { type: string; id: string };
};

export async function listConversations(orgId: string) {
  const rows = await getDb()
    .select({
      id: conversations.id,
      title: conversations.title,
      status: conversations.status,
      channel: conversations.channel,
      agentId: conversations.agentId,
      agentName: agents.name,
      createdAt: conversations.createdAt,
      updatedAt: conversations.updatedAt,
      messageCount: sql<number>`(select count(*) from ${messages} m where m.conversation_id = ${conversations.id})`,
    })
    .from(conversations)
    .innerJoin(agents, and(eq(agents.id, conversations.agentId), eq(agents.orgId, conversations.orgId)))
    .where(eq(conversations.orgId, orgId))
    .orderBy(desc(conversations.updatedAt))
    .limit(200);
  return rows.map((row) => ({ ...row, messageCount: Number(row.messageCount) }));
}

export async function getConversation(orgId: string, conversationId: string) {
  const [conversation] = await getDb()
    .select({
      id: conversations.id,
      title: conversations.title,
      status: conversations.status,
      channel: conversations.channel,
      agentId: conversations.agentId,
      agentVersionId: conversations.agentVersionId,
      agentName: agents.name,
      assignedTo: conversations.assignedTo,
      createdAt: conversations.createdAt,
      updatedAt: conversations.updatedAt,
    })
    .from(conversations)
    .innerJoin(agents, and(eq(agents.id, conversations.agentId), eq(agents.orgId, conversations.orgId)))
    .where(and(eq(conversations.orgId, orgId), eq(conversations.id, conversationId)))
    .limit(1);
  if (!conversation) throw notFound('Conversation not found');
  return conversation;
}

export async function listMessages(orgId: string, conversationId: string) {
  const rows = await getDb()
    .select({
      id: messages.id,
      role: messages.role,
      content: messages.content,
      citations: messages.citations,
      actions: messages.actions,
      mode: messages.mode,
      authorName: schema.users.name,
      createdAt: messages.createdAt,
    })
    .from(messages)
    .leftJoin(schema.users, eq(schema.users.id, messages.authorId))
    .where(and(eq(messages.orgId, orgId), eq(messages.conversationId, conversationId)))
    .orderBy(asc(messages.seq));
  return rows.map((row) => ({ ...row, citations: row.citations as Citation[], actions: row.actions as ActionOutcome[] }));
}

export async function addMessage(
  orgId: string,
  conversationId: string,
  message: { role: 'user' | 'assistant' | 'operator' | 'system'; content: string; citations?: Citation[]; actions?: ActionOutcome[]; mode?: string; authorId?: string | null },
) {
  const db = getDb();
  const [row] = await db
    .insert(messages)
    .values({
      orgId,
      conversationId,
      role: message.role,
      content: message.content,
      citations: message.citations ?? [],
      actions: message.actions ?? [],
      mode: message.mode ?? null,
      authorId: message.authorId ?? null,
    })
    .returning();
  await db
    .update(conversations)
    .set({ updatedAt: new Date() })
    .where(and(eq(conversations.orgId, orgId), eq(conversations.id, conversationId)));
  return row;
}

/**
 * Handover state: open (AI answers) → human (automation paused, an operator replies) → open or closed.
 * While a conversation is in "human", the employee does not answer.
 */
export async function setConversationStatus(orgId: string, actor: Actor, conversationId: string, action: 'take_over' | 'return_to_ai' | 'close' | 'request_handover') {
  const conversation = await getConversation(orgId, conversationId);
  const next = { take_over: 'human', request_handover: 'human', return_to_ai: 'open', close: 'closed' }[action];
  if (conversation.status === 'closed') throw conflict('This conversation is closed.');
  if (action === 'return_to_ai' && conversation.status !== 'human') throw conflict('This conversation is already handled by the AI employee.');
  if (conversation.status === next) return conversation;
  await getDb()
    .update(conversations)
    .set({
      status: next,
      updatedAt: new Date(),
      assignedTo: action === 'take_over' && actor.type === 'user' ? actor.userId : action === 'return_to_ai' ? null : conversation.assignedTo,
    })
    .where(and(eq(conversations.orgId, orgId), eq(conversations.id, conversationId)));
  await audit(orgId, actor, `conversation.${action}`, { type: 'conversation', id: conversationId });
  return { ...conversation, status: next };
}

export async function addOperatorMessage(orgId: string, userId: string, conversationId: string, content: string) {
  const conversation = await getConversation(orgId, conversationId);
  if (conversation.status !== 'human') {
    throw conflict('Take over the conversation before replying, so the AI employee stops answering.', 'not_in_handover');
  }
  return addMessage(orgId, conversationId, { role: 'operator', content, authorId: userId });
}
