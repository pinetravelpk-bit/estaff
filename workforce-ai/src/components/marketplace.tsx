'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { api } from '@/lib/api-client';
import { useAction } from '@/lib/use-action';
import type { Template } from '@/server/templates';
import { Avatar, Button, Input, Notice } from './ui';

export function Marketplace({ templates, canCreate, slotsLeft, planName }: { templates: Template[]; canCreate: boolean; slotsLeft: number; planName: string }) {
  const router = useRouter();
  const { run, error, isPending } = useAction();
  const [query, setQuery] = useState('');
  const visible = templates.filter((template) => `${template.name} ${template.department} ${template.description}`.toLowerCase().includes(query.toLowerCase()));

  async function configure(templateId: string) {
    const agent = await run(templateId, () => api<{ id: string }>('POST', '/agents', { templateId }));
    if (agent) router.push(`/app/employees/${agent.id}`);
  }

  return (
    <>
      {error && <Notice tone="danger" title={error} className="mb-4" />}
      {canCreate && slotsLeft <= 0 && (
        <Notice tone="warn" title={`Your ${planName} plan has no free employee slots`} className="mb-4">
          Archive an employee or change the plan under Usage &amp; plan to add another.
        </Notice>
      )}
      <label className="mb-4 block max-w-sm">
        <span className="sr-only">Search roles</span>
        <Input type="search" placeholder="Search roles…" value={query} onChange={(event) => setQuery(event.target.value)} />
      </label>
      {visible.length === 0 && <p className="py-10 text-center text-sm text-muted">No role matches “{query}”.</p>}
      <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {visible.map((template) => (
          <li key={template.id} className="flex flex-col rounded-[14px] border border-line bg-surface p-5">
            <div className="flex items-start gap-3">
              <Avatar name={template.name} department={template.department} />
              <div className="min-w-0">
                <h2 className="font-semibold tracking-tight">{template.name}</h2>
                <p className="text-xs text-muted">{template.department}</p>
              </div>
            </div>
            <p className="mt-3 flex-1 text-sm text-muted">{template.description}</p>
            {canCreate && (
              <Button variant="secondary" size="sm" className="mt-4 self-start" busy={isPending(template.id)} disabled={slotsLeft <= 0} onClick={() => configure(template.id)}>
                Configure
              </Button>
            )}
          </li>
        ))}
        {canCreate && (
          <li className="flex flex-col rounded-[14px] border border-dashed border-ink/25 p-5">
            <h2 className="font-semibold tracking-tight">Blank employee</h2>
            <p className="mt-2 flex-1 text-sm text-muted">Start without a template and write the role yourself.</p>
            <Button variant="secondary" size="sm" className="mt-4 self-start" busy={isPending('custom')} disabled={slotsLeft <= 0} onClick={() => configure('custom')}>
              Start blank
            </Button>
          </li>
        )}
      </ul>
    </>
  );
}
