import Link from 'next/link';
import { Badge, buttonClass, Card, CardHeader, PageHeader } from '@/components/ui';
import { requireSession } from '@/lib/page-session';
import { timeAgo, titleCase } from '@/lib/format';
import { can } from '@/server/auth/rbac';
import { overview } from '@/server/overview';
import { planOf } from '@/server/plans';

export const metadata = { title: 'Overview' };

export default async function OverviewPage() {
  const session = await requireSession('org:read');
  const data = await overview(session.orgId, { includeActivity: can(session.role, 'audit:read') });
  const plan = planOf(session.plan);
  const canBuild = can(session.role, 'agents:write');

  const steps = [
    { done: data.employees > 0, label: 'Create an AI employee from a template', href: '/app/marketplace', show: canBuild },
    { done: data.readySources > 0, label: 'Add approved knowledge', href: '/app/knowledge', show: can(session.role, 'knowledge:write') },
    { done: data.activeEmployees > 0, label: 'Test it in the sandbox, then activate it', href: '/app/employees', show: canBuild },
    { done: data.liveConversations > 0, label: 'Start a live conversation', href: '/app/conversations', show: can(session.role, 'conversations:write') },
  ].filter((step) => step.show);
  const setupDone = steps.every((step) => step.done);

  const stats: Array<{ label: string; value: number; note: string; href: string; show: boolean }> = [
    { label: 'Active employees', value: data.activeEmployees, note: `${data.employees} of ${plan.employees} on ${plan.name}`, href: '/app/employees', show: can(session.role, 'agents:read') },
    { label: 'Live conversations', value: data.liveConversations, note: 'Last 30 days', href: '/app/conversations', show: can(session.role, 'conversations:read') },
    { label: 'With a person', value: data.handovers, note: 'Handed over, AI paused', href: '/app/conversations', show: can(session.role, 'conversations:read') },
    { label: 'Awaiting approval', value: data.awaitingApproval, note: 'Actions waiting for a decision', href: '/app/tasks', show: can(session.role, 'tasks:read') },
    { label: 'Leads', value: data.leads, note: 'Last 30 days', href: '/app/leads', show: can(session.role, 'crm:read') },
    { label: 'Appointments requested', value: data.appointmentsRequested, note: `${data.appointmentsConfirmed} confirmed by a person`, href: '/app/appointments', show: can(session.role, 'appointments:read') },
    { label: 'Tasks completed', value: data.completedTasks, note: `${data.failedTasks} failed · last 30 days`, href: '/app/tasks', show: can(session.role, 'tasks:read') },
    { label: 'AI requests', value: data.requestsThisMonth, note: `of ${plan.monthlyRequests.toLocaleString('en')} this month`, href: '/app/usage', show: can(session.role, 'usage:read') },
  ].filter((stat) => stat.show);

  return (
    <>
      <PageHeader eyebrow={session.orgName} title={`Hello, ${session.userName.split(' ')[0]}`} description="Live counts from your own records. Nothing here is estimated." />

      {!setupDone && steps.length > 0 && (
        <Card className="mb-6">
          <CardHeader title="Get your first employee working" description={`${steps.filter((s) => s.done).length} of ${steps.length} done`} />
          <ol className="divide-y divide-line-soft">
            {steps.map((step, index) => (
              <li key={step.label} className="flex items-center gap-3 px-5 py-3">
                <span
                  className={`grid h-7 w-7 shrink-0 place-items-center rounded-full text-xs font-semibold ${step.done ? 'bg-ok text-white' : 'border border-line text-muted'}`}
                  aria-hidden="true"
                >
                  {step.done ? '✓' : index + 1}
                </span>
                <span className={`flex-1 text-sm ${step.done ? 'text-muted line-through' : 'font-medium'}`}>{step.label}</span>
                {!step.done && <Link href={step.href} className={buttonClass('secondary', 'sm')}>Open</Link>}
                {step.done && <span className="sr-only">Done</span>}
              </li>
            ))}
          </ol>
        </Card>
      )}

      <ul className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {stats.map((stat) => (
          <li key={stat.label}>
            <Link href={stat.href} className="block h-full rounded-[14px] border border-line bg-surface p-4 transition-colors hover:border-ink/40">
              <p className="text-sm text-muted">{stat.label}</p>
              <p className="mt-1 text-3xl font-semibold tracking-tight tabular-nums">{stat.value.toLocaleString('en')}</p>
              <p className="mt-1 text-xs text-muted">{stat.note}</p>
            </Link>
          </li>
        ))}
      </ul>

      {can(session.role, 'audit:read') && (
        <Card className="mt-6">
          <CardHeader title="Recent activity" description="From the audit log" action={<Link href="/app/settings" className={buttonClass('ghost', 'sm')}>Full log</Link>} />
          {data.activity.length === 0 ? (
            <p className="px-5 py-8 text-center text-sm text-muted">No activity yet.</p>
          ) : (
            <ul className="divide-y divide-line-soft">
              {data.activity.map((entry) => (
                <li key={entry.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-5 py-2.5 text-sm">
                  <Badge tone={entry.actorType === 'agent' ? 'brand' : 'neutral'}>{entry.actorType === 'user' ? (entry.actorName ?? 'Member') : entry.actorType === 'agent' ? 'AI employee' : 'System'}</Badge>
                  <span className="font-medium">{titleCase(entry.action)}</span>
                  {entry.summary && <span className="text-muted">{entry.summary}</span>}
                  <span className="ml-auto text-xs text-faint">{timeAgo(entry.createdAt)}</span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      )}
    </>
  );
}
