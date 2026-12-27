import { and, eq } from 'drizzle-orm';
import { resolveChatConfig, type ToolId } from '../agents';
import { audit } from '../audit';
import type { Session } from '../auth/session';
import { addMessage, getConversation, listMessages, type ActionOutcome, type Citation } from '../conversations';
import { getDb, schema } from '../db/client';
import { conflict } from '../errors';
import { retrieve } from '../knowledge';
import { createTask } from '../tasks';
import { describeProposal, executeTool, parseToolInput, TOOLS, type ToolProposal } from '../tools/registry';
import { assertWithinBudget, recordUsage } from '../usage';
import { proposeTools, looksLikeQuestion } from './intent';
import { getChatProvider } from './providers';

export type ChatRequest = {
  agentId: string;
  message: string;
  conversationId?: string;
  /** sandbox: latest saved config, nothing is written besides the transcript. live: published config, tools run. */
  mode: 'sandbox' | 'live';
};

export type ChatEvent =
  | { type: 'meta'; conversationId: string; provider: string; mode: 'sandbox' | 'live' }
  | { type: 'delta'; text: string }
  | { type: 'done'; result: ChatResult };

export type ChatResult = {
  conversationId: string;
  messageId: string;
  answer: string;
  mode: string;
  citations: Citation[];
  actions: ActionOutcome[];
  conversationStatus: string;
};

/**
 * One turn of a conversation:
 *   tenant/permission check (router) → pinned configuration → budget → scoped retrieval →
 *   answer → proposed operations → validation + permission + approval rule → execute & verify →
 *   reply that states only what actually happened → audit + usage.
 */
export async function runChat(session: Session, request: ChatRequest, emit: (event: ChatEvent) => void = () => {}): Promise<ChatResult> {
  const { orgId } = session;
  const { agent, config, versionId } = await resolveChatConfig(orgId, request.agentId, request.mode);
  await assertWithinBudget(orgId, session.plan);
  const channel = request.mode === 'sandbox' ? 'sandbox' : 'internal';

  let conversationId = request.conversationId;
  if (conversationId) {
    const conversation = await getConversation(orgId, conversationId);
    if (conversation.agentId !== agent.id || conversation.channel !== channel) throw conflict('This conversation belongs to a different employee or mode.');
    if (conversation.status === 'human') throw conflict('A team member has taken over this conversation, so the AI employee is paused here.', 'handover_active');
    if (conversation.status === 'closed') throw conflict('This conversation is closed. Start a new one.', 'conversation_closed');
  } else {
    const [conversation] = await getDb()
      .insert(schema.conversations)
      .values({ orgId, agentId: agent.id, agentVersionId: versionId, channel, title: request.message.slice(0, 80), createdBy: session.userId })
      .returning();
    conversationId = conversation.id;
  }

  const provider = getChatProvider();
  emit({ type: 'meta', conversationId, provider: provider.id, mode: request.mode });

  const history = (await listMessages(orgId, conversationId))
    .filter((message) => message.role === 'user' || message.role === 'assistant')
    .map((message) => ({ role: message.role as 'user' | 'assistant', content: message.content }));
  await addMessage(orgId, conversationId, { role: 'user', content: request.message, authorId: session.userId });

  // Retrieval is limited to this organization and, if configured, to the sources this employee may use.
  const sources = await retrieve(orgId, request.message, {
    sourceIds: config.knowledgeScope.mode === 'selected' ? config.knowledgeScope.sourceIds : null,
  });
  const { proposals, missing } = proposeTools(request.message, config.tools, session.timezone);

  // When the message only asks for an action ("my email is …, I need a room"), the reply is the action's
  // outcome. Knowledge is quoted alongside it only if the customer also asked a question; otherwise a
  // loosely matching passage would be recited at someone who just left their contact details.
  const answerNeeded = proposals.length === 0 || (sources.length > 0 && looksLikeQuestion(request.message));
  const parts: string[] = [];
  // "action" marks a reply that only reports an action: no model or knowledge was used for its text.
  let generated = { text: '', mode: 'action' as string, grounded: false };
  if (answerNeeded) {
    generated = await provider.generate({ agent: config, question: request.message, history, sources }, (text) => emit({ type: 'delta', text }));
    parts.push(generated.text);
  }

  const actions: ActionOutcome[] = [];
  for (const proposal of proposals) {
    const action = await handleProposal(session, { proposal, agentId: agent.id, conversationId, sandbox: request.mode === 'sandbox', approval: config.tools[proposal.tool].approval });
    actions.push(action);
  }

  const followUps = [...actions.map((action) => actionSentence(action, config.handoverMessage)), ...missing.map(missingSentence)].filter(Boolean);
  if (followUps.length) {
    const extra = (parts.length ? '\n\n' : '') + followUps.join('\n');
    emit({ type: 'delta', text: extra });
    parts.push(followUps.join('\n'));
  }

  const answer = parts.join('\n\n');
  const citations: Citation[] = generated.grounded
    ? sources.map((source) => ({ sourceId: source.sourceId, title: source.title, ordinal: source.ordinal, score: source.score }))
    : [];
  const saved = await addMessage(orgId, conversationId, { role: 'assistant', content: answer, citations, actions, mode: generated.mode });
  await recordUsage({
    orgId,
    agentId: agent.id,
    channel,
    provider: provider.id,
    model: provider.model,
    inputChars: request.message.length + sources.reduce((total, source) => total + source.content.length, 0),
    outputChars: answer.length,
  });

  const [{ status }] = await getDb()
    .select({ status: schema.conversations.status })
    .from(schema.conversations)
    .where(and(eq(schema.conversations.orgId, orgId), eq(schema.conversations.id, conversationId)));

  const result: ChatResult = { conversationId, messageId: saved.id, answer, mode: generated.mode, citations, actions, conversationStatus: status };
  emit({ type: 'done', result });
  return result;
}

async function handleProposal(
  session: Session,
  params: { proposal: ToolProposal; agentId: string; conversationId: string; sandbox: boolean; approval: 'auto' | 'required' },
): Promise<ActionOutcome> {
  const { proposal, agentId, conversationId, sandbox, approval } = params;
  const tool = proposal.tool as ToolId;
  const title = TOOLS[tool].title;
  const parsed = parseToolInput(tool, proposal.input);
  if (!parsed.success) return { tool, outcome: 'failed', summary: `${title}: the details were incomplete` };
  const description = describeProposal(tool, parsed.data, session.timezone);

  // Sandbox runs never write records or trigger anything.
  if (sandbox) return { tool, outcome: 'simulated', summary: `Sandbox: would ${approval === 'required' ? 'ask a person to approve' : 'run'} — ${description}` };

  if (approval === 'required') {
    const task = await createTask(getDb(), {
      orgId: session.orgId,
      kind: 'tool_action',
      title: description,
      details: `Proposed by an AI employee during a conversation. Approving runs "${title}".`,
      payload: { tool, input: parsed.data },
      status: 'awaiting_approval',
      agentId,
      conversationId,
    });
    await audit(session.orgId, { type: 'agent', agentId }, 'task.proposed', { type: 'task', id: task.id, summary: title });
    return { tool, outcome: 'awaiting_approval', summary: description, ref: { type: 'task', id: task.id } };
  }

  try {
    const result = await executeTool(
      tool,
      {
        orgId: session.orgId,
        agentId,
        conversationId,
        timezone: session.timezone,
        // One operation per tool per customer message: re-processing the same turn cannot duplicate it.
        idempotencyKey: `chat:${conversationId}:${tool}:${Buffer.from(JSON.stringify(parsed.data)).toString('base64url').slice(0, 64)}`,
        actor: { type: 'agent', agentId },
      },
      parsed.data,
    );
    return { tool, outcome: 'executed', summary: result.summary, ref: result.ref };
  } catch (error) {
    const reason = error instanceof Error ? error.message : 'The action failed';
    return { tool, outcome: 'failed', summary: `${title} failed: ${reason}` };
  }
}

/** What the customer is told. Success is only stated for an executed-and-verified action. */
function actionSentence(action: ActionOutcome, handoverMessage: string): string {
  if (action.outcome === 'simulated') {
    if (action.tool === 'capture_lead') return 'In a live conversation I would save these details for the team. This is a sandbox test, so nothing was saved.';
    if (action.tool === 'request_appointment') return 'In a live conversation I would pass this appointment request to the team. This is a sandbox test, so nothing was recorded.';
    return 'In a live conversation I would hand this over to a team member. This is a sandbox test, so nothing changed.';
  }
  if (action.outcome === 'failed') {
    if (action.tool === 'request_appointment') return `I couldn't record that appointment request. ${action.summary.replace(/^.*failed: /, '')}`;
    return "I wasn't able to record that just now. A team member can help.";
  }
  if (action.outcome === 'awaiting_approval') {
    if (action.tool === 'request_appointment') return 'I have passed your appointment request to the team. It is not booked yet — a team member will review it.';
    return 'I have passed your details to the team for review.';
  }
  if (action.tool === 'capture_lead') return 'I have saved your details so the team can follow up.';
  if (action.tool === 'request_appointment') return `${action.summary}. It is a request, not a confirmed booking — a team member will confirm it.`;
  if (action.tool === 'request_handover') return handoverMessage;
  return action.summary;
}

function missingSentence(missing: 'appointment_time' | 'contact_details'): string {
  if (missing === 'appointment_time') {
    const tomorrow = new Date(Date.now() + 86_400_000).toISOString().slice(0, 10);
    return `To request an appointment, please tell me the date and time, for example ${tomorrow} 14:30.`;
  }
  return 'Please share an email address or phone number so the team can follow up.';
}
