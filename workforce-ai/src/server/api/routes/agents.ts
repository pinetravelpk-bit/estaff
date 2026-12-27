import { z } from 'zod';
import {
  agentConfigPatchSchema,
  createAgent,
  deployAgent,
  getAgent,
  listAgents,
  listVersions,
  rollbackAgent,
  setAgentStatus,
  updateAgentConfig,
} from '../../agents';
import type { Session } from '../../auth/session';
import { addOperatorMessage, getConversation, listConversations, listMessages, setConversationStatus } from '../../conversations';
import { runChat, type ChatEvent, type ChatRequest } from '../../engine/chat';
import { ApiError } from '../../errors';
import { rateLimit } from '../../ratelimit';
import { TEMPLATES } from '../../templates';
import { TOOLS } from '../../tools/registry';
import { created, route } from '../router';

route('GET', '/templates', { permission: 'agents:read' }, () => TEMPLATES);

route('GET', '/tools', { permission: 'agents:read' }, () =>
  Object.values(TOOLS).map((tool) => ({ id: tool.id, title: tool.title, description: tool.description, effect: tool.effect })),
);

route('GET', '/agents', { permission: 'agents:read' }, ({ session }) => listAgents(session.orgId));

route(
  'POST',
  '/agents',
  { permission: 'agents:write', body: z.object({ templateId: z.string().trim().max(40).optional(), name: z.string().trim().min(1).max(80).optional() }) },
  async ({ session, body }) => created(await createAgent(session.orgId, session.userId, session.plan, body)),
);

route('GET', '/agents/:agentId', { permission: 'agents:read' }, ({ session, params }) => getAgent(session.orgId, params.agentId));

route(
  'PATCH',
  '/agents/:agentId',
  { permission: 'agents:write', body: agentConfigPatchSchema.extend({ note: z.string().trim().max(200).optional() }) },
  async ({ session, params, body }) => {
    const { note, ...patch } = body;
    const version = await updateAgentConfig(session.orgId, session.userId, params.agentId, patch, note);
    return { version: version.version, agent: await getAgent(session.orgId, params.agentId) };
  },
);

route('POST', '/agents/:agentId/deploy', { permission: 'agents:write' }, async ({ session, params }) => {
  await deployAgent(session.orgId, session.userId, params.agentId);
  return getAgent(session.orgId, params.agentId);
});

route('POST', '/agents/:agentId/pause', { permission: 'agents:write' }, async ({ session, params }) => {
  await setAgentStatus(session.orgId, session.userId, params.agentId, 'paused');
  return getAgent(session.orgId, params.agentId);
});

route('POST', '/agents/:agentId/archive', { permission: 'agents:write' }, async ({ session, params }) => {
  await setAgentStatus(session.orgId, session.userId, params.agentId, 'archived');
  return { ok: true };
});

route('GET', '/agents/:agentId/versions', { permission: 'agents:read' }, ({ session, params }) => listVersions(session.orgId, params.agentId));

route('POST', '/agents/:agentId/rollback', { permission: 'agents:write', body: z.object({ versionId: z.string().uuid() }) }, ({ session, params, body }) =>
  rollbackAgent(session.orgId, session.userId, params.agentId, body.versionId),
);

// ── Chat ────────────────────────────────────────────────────────────────────

const chatBody = z.object({
  message: z.string().trim().min(1, 'Type a message').max(4000),
  conversationId: z.string().uuid().optional(),
});

/** Answers as JSON, or as a Server-Sent Events stream when the client asks for text/event-stream. */
function chatResponse(req: Request, session: Session, request: ChatRequest) {
  rateLimit(`chat:${session.userId}`, 30);
  if (!req.headers.get('accept')?.includes('text/event-stream')) return runChat(session, request);

  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (event: string, data: unknown) => controller.enqueue(encoder.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`));
      try {
        await runChat(session, request, (event: ChatEvent) => send(event.type, event));
      } catch (error) {
        const known = error instanceof ApiError;
        if (!known) console.error('[chat] stream failed', error);
        send('error', { code: known ? error.code : 'internal', message: known ? error.message : 'Something went wrong. Please try again.' });
      } finally {
        controller.close();
      }
    },
  });
  return new Response(stream, {
    headers: { 'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-store, no-transform', 'X-Accel-Buffering': 'no' },
  });
}

/** Sandbox test: latest saved configuration, works for drafts, never writes records. Builders only. */
route('POST', '/agents/:agentId/test', { permission: 'agents:write', body: chatBody }, ({ req, session, params, body }) =>
  chatResponse(req, session, { agentId: params.agentId, message: body.message, conversationId: body.conversationId, mode: 'sandbox' }),
);

/** Live internal chat: published configuration, tools run under their approval rules. */
route('POST', '/agents/:agentId/chat', { permission: 'conversations:write', body: chatBody }, ({ req, session, params, body }) =>
  chatResponse(req, session, { agentId: params.agentId, message: body.message, conversationId: body.conversationId, mode: 'live' }),
);

route('GET', '/conversations', { permission: 'conversations:read' }, ({ session }) => listConversations(session.orgId));

route('GET', '/conversations/:conversationId', { permission: 'conversations:read' }, async ({ session, params }) => ({
  ...(await getConversation(session.orgId, params.conversationId)),
  messages: await listMessages(session.orgId, params.conversationId),
}));

route(
  'POST',
  '/conversations/:conversationId/handover',
  { permission: 'conversations:write', body: z.object({ action: z.enum(['take_over', 'return_to_ai', 'close']) }) },
  ({ session, params, body }) => setConversationStatus(session.orgId, { type: 'user', userId: session.userId }, params.conversationId, body.action),
);

route(
  'POST',
  '/conversations/:conversationId/messages',
  { permission: 'conversations:write', body: z.object({ content: z.string().trim().min(1).max(4000) }) },
  async ({ session, params, body }) => created(await addOperatorMessage(session.orgId, session.userId, params.conversationId, body.content)),
);
