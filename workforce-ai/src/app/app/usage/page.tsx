import { PlanPicker } from '@/components/plan-picker';
import { Card, CardHeader, EmptyState, Notice, PageHeader, Table } from '@/components/ui';
import { requireSession } from '@/lib/page-session';
import { formatDate } from '@/lib/format';
import { can } from '@/server/auth/rbac';
import { PLANS, planOf } from '@/server/plans';
import { usageSummary } from '@/server/usage';

export const metadata = { title: 'Usage & plan' };

const PROVIDER_LABELS: Record<string, string> = { offline: 'Offline extractive mode', ollama: 'Ollama (local model)' };

export default async function UsagePage() {
  const session = await requireSession('usage:read');
  const usage = await usageSummary(session.orgId, session.plan);
  const plan = planOf(session.plan);
  const percent = Math.min(100, Math.round((usage.used / usage.limit) * 100));
  const tone = percent >= 100 ? 'bg-danger' : percent >= 80 ? 'bg-warn' : 'bg-brand';

  return (
    <>
      <PageHeader eyebrow="Billing" title="Usage & plan" description="AI replies counted this calendar month, and the limits your plan sets." />
      <div className="space-y-5">
        <Notice tone="info" title="Plans are a no-charge simulation in this build">
          No payment provider is connected and no money is collected. Choosing a plan only changes the limits the server enforces. List prices are the proposed prices from the product plan.
        </Notice>

        <Card className="p-5">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="text-sm text-muted">AI replies since {formatDate(usage.periodStart)}</p>
              <p className="mt-1 text-3xl font-semibold tabular-nums">
                {usage.used.toLocaleString('en')} <span className="text-base font-normal text-muted">of {usage.limit.toLocaleString('en')}</span>
              </p>
            </div>
            <p className="text-sm text-muted">{plan.name} plan · {percent}% used</p>
          </div>
          <div className="mt-4 h-2.5 overflow-hidden rounded-full bg-line-soft" role="progressbar" aria-valuemin={0} aria-valuemax={usage.limit} aria-valuenow={Math.min(usage.used, usage.limit)} aria-label="Monthly AI replies used">
            <div className={`h-full rounded-full ${tone}`} style={{ width: `${percent}%` }} />
          </div>
          {percent >= 100 && <p className="mt-3 text-sm text-danger">The monthly limit is reached. Employees stop replying until next month or a larger plan.</p>}
          <p className="mt-3 text-xs text-muted">Sandbox tests in the builder count too. Local and offline models have no per-reply fee; the cost is the machine they run on.</p>
        </Card>

        <div className="grid gap-5 lg:grid-cols-2">
          <Card>
            <CardHeader title="By model" />
            {usage.byProvider.length === 0 ? (
              <EmptyState title="No replies this month" />
            ) : (
              <Table>
                <thead>
                  <tr>
                    <th>Model</th>
                    <th>Channel</th>
                    <th className="text-right">Replies</th>
                    <th className="text-right">Characters in / out</th>
                  </tr>
                </thead>
                <tbody>
                  {usage.byProvider.map((row, index) => (
                    <tr key={index}>
                      <td>
                        <p className="font-medium">{PROVIDER_LABELS[row.provider] ?? row.provider}</p>
                        <p className="text-xs text-muted">{row.model}</p>
                      </td>
                      <td className="capitalize">{row.channel === 'internal' ? 'Live' : row.channel}</td>
                      <td className="text-right tabular-nums">{row.requests.toLocaleString('en')}</td>
                      <td className="text-right tabular-nums">
                        {row.inputChars.toLocaleString('en')} / {row.outputChars.toLocaleString('en')}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            )}
          </Card>
          <Card>
            <CardHeader title="By AI employee" />
            {usage.byAgent.length === 0 ? (
              <EmptyState title="No replies this month" />
            ) : (
              <Table>
                <thead>
                  <tr>
                    <th>Employee</th>
                    <th className="text-right">Replies</th>
                  </tr>
                </thead>
                <tbody>
                  {usage.byAgent.map((row, index) => (
                    <tr key={index}>
                      <td className="font-medium">{row.name ?? 'Deleted employee'}</td>
                      <td className="text-right tabular-nums">{row.requests.toLocaleString('en')}</td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            )}
          </Card>
        </div>

        <Card>
          <CardHeader title="Plan" description={can(session.role, 'billing:manage') ? 'Switching takes effect immediately.' : 'Only an owner or a billing member can change the plan.'} />
          <div className="p-5">
            <PlanPicker plans={PLANS} current={session.plan} canManage={can(session.role, 'billing:manage')} />
          </div>
        </Card>
      </div>
    </>
  );
}
