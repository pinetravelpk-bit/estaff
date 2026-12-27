import Link from 'next/link';
import { Avatar, Badge, buttonClass, Card, EmptyState, PageHeader, StatusBadge } from '@/components/ui';
import { requireSession } from '@/lib/page-session';
import { timeAgo } from '@/lib/format';
import { listAgents } from '@/server/agents';
import { can } from '@/server/auth/rbac';
import { planOf } from '@/server/plans';

export const metadata = { title: 'AI employees' };

export default async function EmployeesPage() {
  const session = await requireSession('agents:read');
  const agents = await listAgents(session.orgId);
  const plan = planOf(session.plan);
  const canBuild = can(session.role, 'agents:write');
  return (
    <>
      <PageHeader
        eyebrow="AI employees"
        title="Your AI employees"
        description={`${agents.length} of ${plan.employees} on the ${plan.name} plan.`}
        action={canBuild && <Link href="/app/marketplace" className={buttonClass('primary')}>Add employee</Link>}
      />
      {agents.length === 0 ? (
        <Card>
          <EmptyState title="No AI employees yet" action={canBuild && <Link href="/app/marketplace" className={buttonClass('primary')}>Choose a role template</Link>}>
            {canBuild ? 'Pick a role in the marketplace to create your first employee. It starts as a draft with no tools enabled.' : 'An owner or admin can create AI employees from the marketplace.'}
          </EmptyState>
        </Card>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {agents.map((agent) => (
            <li key={agent.id}>
              <Link href={`/app/employees/${agent.id}`} className="flex h-full flex-col rounded-[14px] border border-line bg-surface p-5 transition-colors hover:border-ink/40">
                <div className="flex items-start gap-3">
                  <Avatar name={agent.name} department={agent.department} />
                  <div className="min-w-0 flex-1">
                    <h2 className="truncate font-semibold tracking-tight">{agent.name}</h2>
                    <p className="text-xs text-muted">{agent.department}</p>
                  </div>
                  <StatusBadge status={agent.status} />
                </div>
                <div className="mt-4 flex flex-wrap items-center gap-2 text-xs text-muted">
                  {agent.status === 'active' && agent.publishedVersionId !== agent.currentVersionId && <Badge tone="warn">Unpublished changes</Badge>}
                  <span>Updated {timeAgo(agent.updatedAt)}</span>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
