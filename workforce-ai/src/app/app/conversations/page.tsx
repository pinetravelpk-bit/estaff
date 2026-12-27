import Link from 'next/link';
import { NewConversation } from '@/components/new-conversation';
import { Badge, Card, CardHeader, EmptyState, PageHeader, StatusBadge } from '@/components/ui';
import { requireSession } from '@/lib/page-session';
import { plural, timeAgo } from '@/lib/format';
import { listAgents } from '@/server/agents';
import { can } from '@/server/auth/rbac';
import { listConversations } from '@/server/conversations';

export const metadata = { title: 'Conversations' };

export default async function ConversationsPage() {
  const session = await requireSession('conversations:read');
  const [conversations, agents] = await Promise.all([listConversations(session.orgId), listAgents(session.orgId)]);
  const active = agents.filter((agent) => agent.status === 'active');
  const canWrite = can(session.role, 'conversations:write');
  return (
    <>
      <PageHeader eyebrow="Inbox" title="Conversations" description="Every conversation with its sources and actions. Take one over to pause the AI and reply yourself." />
      <div className="space-y-5">
        {canWrite && active.length > 0 && <NewConversation agents={active.map(({ id, name }) => ({ id, name }))} />}
        <Card>
          <CardHeader title="History" description={conversations.length ? plural(conversations.length, 'conversation') : undefined} />
          {conversations.length === 0 ? (
            <EmptyState title="No conversations yet">
              {active.length === 0 ? 'Activate an AI employee first, then start a conversation here or test it in the builder.' : 'Start a conversation above to see it here.'}
            </EmptyState>
          ) : (
            <ul className="divide-y divide-line-soft">
              {conversations.map((conversation) => (
                <li key={conversation.id}>
                  <Link href={`/app/conversations/${conversation.id}`} className="flex flex-wrap items-center gap-x-3 gap-y-1.5 px-5 py-3 hover:bg-paper/70">
                    <div className="min-w-0 flex-1 basis-56">
                      <p className="truncate font-medium">{conversation.title}</p>
                      <p className="text-xs text-muted">
                        {conversation.agentName} · {plural(conversation.messageCount, 'message')} · {timeAgo(conversation.updatedAt)}
                      </p>
                    </div>
                    {conversation.channel === 'sandbox' && <Badge>Sandbox</Badge>}
                    <StatusBadge status={conversation.status} />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </>
  );
}
