'use client';

import { useRouter } from 'next/navigation';
import { api } from '@/lib/api-client';
import { useAction } from '@/lib/use-action';
import { Badge, Button, Notice } from './ui';

type Plan = { name: string; priceUsd: number; employees: number; monthlyRequests: number };

export function PlanPicker({ plans, current, canManage }: { plans: Record<string, Plan>; current: string; canManage: boolean }) {
  const router = useRouter();
  const { run, error, isPending, pending } = useAction();

  async function choose(plan: string) {
    const done = await run(plan, () => api('PATCH', '/billing/plan', { plan }).then(() => true));
    if (done) router.refresh();
  }

  return (
    <div>
      {error && <Notice tone="danger" title={error} className="mb-4" />}
      <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {Object.entries(plans).map(([id, plan]) => {
          const active = id === current;
          return (
            <li key={id} className={`flex flex-col rounded-xl border p-4 ${active ? 'border-brand bg-brand-soft/50' : 'border-line bg-surface'}`}>
              <div className="flex items-center justify-between gap-2">
                <p className="font-semibold">{plan.name}</p>
                {active && <Badge tone="brand">Current</Badge>}
              </div>
              <p className="mt-2 text-2xl font-semibold tabular-nums">
                ${plan.priceUsd}
                <span className="text-sm font-normal text-muted"> /month list price</span>
              </p>
              <ul className="mt-3 flex-1 space-y-1 text-sm text-muted">
                <li>{plan.employees.toLocaleString('en')} active AI employee{plan.employees === 1 ? '' : 's'}</li>
                <li>{plan.monthlyRequests.toLocaleString('en')} AI replies per month</li>
              </ul>
              {canManage && !active && (
                <Button variant="secondary" size="sm" className="mt-4" busy={isPending(id)} disabled={pending !== null} onClick={() => choose(id)}>
                  Switch — no charge
                </Button>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
