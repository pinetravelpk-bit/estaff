'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { api } from '@/lib/api-client';
import { plural, timeAgo, titleCase } from '@/lib/format';
import { useAction } from '@/lib/use-action';
import { Badge, Button, Card, CardHeader, EmptyState, Field, Input, Notice, Select, StatusBadge, Table, Textarea } from './ui';

type Lead = {
  id: string;
  stage: string;
  requirement: string;
  source: string;
  conversationId: string | null;
  createdAt: string | Date;
  name: string;
  email: string | null;
  phone: string | null;
  consent: boolean;
  leadCount: number;
};

const empty = { name: '', email: '', phone: '', requirement: '', consent: false };

export function LeadBoard({ leads, stages, canWrite }: { leads: Lead[]; stages: readonly string[]; canWrite: boolean }) {
  const router = useRouter();
  const { run, error, isPending } = useAction();
  const [form, setForm] = useState(empty);
  const [open, setOpen] = useState(false);
  // One key per form fill, so a double submit or a retry cannot create the lead twice.
  const [requestKey, setRequestKey] = useState(() => crypto.randomUUID());

  async function add(event: FormEvent) {
    event.preventDefault();
    const created = await run('add', () => api('POST', '/leads', form, { 'Idempotency-Key': requestKey }));
    if (created) {
      setForm(empty);
      setRequestKey(crypto.randomUUID());
      setOpen(false);
      router.refresh();
    }
  }

  async function setStage(lead: Lead, stage: string) {
    await run(`stage-${lead.id}`, () => api('PATCH', `/leads/${lead.id}`, { stage }));
    router.refresh();
  }

  return (
    <div className="space-y-5">
      {error && <Notice tone="danger" title={error} />}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        {stages.map((stage) => (
          <div key={stage} className="rounded-xl border border-line bg-surface px-4 py-3">
            <p className="text-xs font-medium text-muted">{titleCase(stage)}</p>
            <p className="mt-1 text-2xl font-semibold tabular-nums">{leads.filter((lead) => lead.stage === stage).length}</p>
          </div>
        ))}
      </div>

      {canWrite && (
        <Card>
          <CardHeader
            title="Add a lead"
            description="Leads captured by employees in live chats appear here automatically."
            action={
              <Button variant="secondary" size="sm" onClick={() => setOpen(!open)} aria-expanded={open}>
                {open ? 'Close' : 'Add manually'}
              </Button>
            }
          />
          {open && (
            <form onSubmit={add} className="grid gap-4 p-5 sm:grid-cols-3">
              <Field label="Name">
                <Input value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} required maxLength={120} autoComplete="off" />
              </Field>
              <Field label="Email">
                <Input type="email" value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} maxLength={150} autoComplete="off" />
              </Field>
              <Field label="Phone">
                <Input type="tel" value={form.phone} onChange={(event) => setForm({ ...form, phone: event.target.value })} maxLength={40} autoComplete="off" />
              </Field>
              <Field label="What do they need?" className="sm:col-span-3">
                <Textarea rows={2} value={form.requirement} onChange={(event) => setForm({ ...form, requirement: event.target.value })} maxLength={2000} />
              </Field>
              <label className="flex items-start gap-2 text-sm sm:col-span-3">
                <input type="checkbox" checked={form.consent} onChange={(event) => setForm({ ...form, consent: event.target.checked })} className="mt-0.5 size-4 accent-brand" />
                <span>This person agreed to be contacted about their enquiry.</span>
              </label>
              <div className="sm:col-span-3">
                <Button type="submit" busy={isPending('add')} disabled={!form.name.trim() || (!form.email.trim() && !form.phone.trim())}>
                  Save lead
                </Button>
                <span className="ml-3 text-xs text-muted">An email or phone number is required.</span>
              </div>
            </form>
          )}
        </Card>
      )}

      <Card>
        <CardHeader title="All leads" description={leads.length ? plural(leads.length, 'lead') : undefined} />
        {leads.length === 0 ? (
          <EmptyState title="No leads yet">When a visitor shares contact details in a live conversation, the employee saves them here.</EmptyState>
        ) : (
          <Table>
            <thead>
              <tr>
                <th>Contact</th>
                <th>Requirement</th>
                <th>Source</th>
                <th>Stage</th>
              </tr>
            </thead>
            <tbody>
              {leads.map((lead) => (
                <tr key={lead.id}>
                  <td>
                    <p className="font-medium">{lead.name}</p>
                    <p className="text-xs text-muted">{[lead.email, lead.phone].filter(Boolean).join(' · ') || 'No contact details'}</p>
                    <p className="mt-1 flex flex-wrap gap-1">
                      {lead.leadCount > 1 && <Badge>{lead.leadCount} enquiries</Badge>}
                      {!lead.consent && <Badge tone="warn">No contact consent recorded</Badge>}
                    </p>
                  </td>
                  <td className="max-w-xs">
                    <p className="line-clamp-3 text-sm">{lead.requirement || <span className="text-muted">—</span>}</p>
                  </td>
                  <td className="whitespace-nowrap text-sm">
                    {lead.conversationId ? (
                      <Link href={`/app/conversations/${lead.conversationId}`} className="font-medium text-brand hover:underline">
                        Chat
                      </Link>
                    ) : (
                      titleCase(lead.source)
                    )}
                    <p className="text-xs text-muted">{timeAgo(lead.createdAt)}</p>
                  </td>
                  <td>
                    {canWrite ? (
                      <label>
                        <span className="sr-only">Stage for {lead.name}</span>
                        <Select value={lead.stage} disabled={isPending(`stage-${lead.id}`)} onChange={(event) => setStage(lead, event.target.value)} className="h-9 w-36">
                          {stages.map((stage) => (
                            <option key={stage} value={stage}>
                              {titleCase(stage)}
                            </option>
                          ))}
                        </Select>
                      </label>
                    ) : (
                      <StatusBadge status={lead.stage} />
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </Table>
        )}
      </Card>
    </div>
  );
}
