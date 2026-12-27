'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { api } from '@/lib/api-client';
import { timeAgo } from '@/lib/format';
import { useAction } from '@/lib/use-action';
import { Badge, Button, Card, CardHeader, EmptyState, Field, Input, Notice, Select, StatusBadge, Textarea, Toggle } from './ui';

type Workflow = { id: string; name: string; trigger: string; action: string; template: string; requiresApproval: boolean; enabled: boolean };
type Run = { id: string; workflowName: string; trigger: string; status: string; taskId: string | null; error: string | null; createdAt: string | Date };

const TRIGGER_LABELS: Record<string, string> = { manual: 'When someone runs it', 'lead.created': 'When a lead is created' };
const ACTION_LABELS: Record<string, string> = { create_task: 'Create a task for the team', draft_followup: 'Draft a follow-up message' };
const empty = { name: '', trigger: 'manual', action: 'create_task', template: '', requiresApproval: true };

export function WorkflowManager({ workflows, runs, canWrite, canRun, queueMode }: { workflows: Workflow[]; runs: Run[]; canWrite: boolean; canRun: boolean; queueMode: string }) {
  const router = useRouter();
  const { run, error, isPending } = useAction();
  const [form, setForm] = useState(empty);
  const [inputs, setInputs] = useState<Record<string, string>>({});
  const [notice, setNotice] = useState<string | null>(null);
  const isDraft = form.action === 'draft_followup';

  async function create(event: FormEvent) {
    event.preventDefault();
    const created = await run('create', () => api('POST', '/workflows', { ...form, requiresApproval: isDraft ? true : form.requiresApproval }));
    if (created) {
      setForm(empty);
      router.refresh();
    }
  }

  async function act(key: string, action: () => Promise<unknown>) {
    const done = await run(key, () => action().then(() => true));
    if (done) router.refresh();
  }

  async function runNow(workflow: Workflow) {
    setNotice(null);
    const result = await run(`run-${workflow.id}`, () =>
      api<{ queued: boolean; run: { status: string } | null }>('POST', `/workflows/${workflow.id}/run`, { input: inputs[workflow.id] ?? '' }, { 'Idempotency-Key': crypto.randomUUID() }),
    );
    if (result) {
      setNotice(result.queued ? `“${workflow.name}” was queued. The worker will run it shortly.` : `“${workflow.name}” ran. See the result below and in Approvals.`);
      setInputs({ ...inputs, [workflow.id]: '' });
      router.refresh();
    }
  }

  return (
    <div className="space-y-5">
      {error && <Notice tone="danger" title={error} />}
      {notice && <Notice tone="ok" title={notice} />}

      {canWrite && (
        <Card>
          <CardHeader title="New workflow" description="One trigger, one action. Drafts are never sent automatically — no outbound channel is connected." />
          <form onSubmit={create} className="grid gap-4 p-5 sm:grid-cols-3">
            <Field label="Name">
              <Input value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} required maxLength={120} placeholder="e.g. Follow up new leads" />
            </Field>
            <Field label="Trigger">
              <Select value={form.trigger} onChange={(event) => setForm({ ...form, trigger: event.target.value })}>
                {Object.entries(TRIGGER_LABELS).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Action">
              <Select value={form.action} onChange={(event) => setForm({ ...form, action: event.target.value })}>
                {Object.entries(ACTION_LABELS).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </Select>
            </Field>
            <Field
              label={isDraft ? 'Draft text' : 'Task text'}
              className="sm:col-span-3"
              hint={
                <>
                  Placeholders: <code>{'{{input}}'}</code>
                  {form.trigger === 'lead.created' && (
                    <>
                      , <code>{'{{lead.name}}'}</code>, <code>{'{{lead.requirement}}'}</code>
                    </>
                  )}
                  . Unknown placeholders are left as written.
                </>
              }
            >
              <Textarea rows={3} value={form.template} onChange={(event) => setForm({ ...form, template: event.target.value })} required maxLength={2000} placeholder={isDraft ? 'Hello {{lead.name}}, thank you for your enquiry…' : 'Call {{lead.name}} about: {{lead.requirement}}'} />
            </Field>
            <div className="sm:col-span-3">
              <Toggle
                checked={isDraft ? true : form.requiresApproval}
                disabled={isDraft}
                onChange={(value) => setForm({ ...form, requiresApproval: value })}
                label="Require approval first"
                description={isDraft ? 'Drafts always need a person to approve them.' : 'When off, the task goes straight to the team’s to-do list.'}
              />
            </div>
            <div className="sm:col-span-3">
              <Button type="submit" busy={isPending('create')} disabled={!form.name.trim() || !form.template.trim()}>
                Create workflow
              </Button>
            </div>
          </form>
        </Card>
      )}

      <Card>
        <CardHeader title="Workflows" />
        {workflows.length === 0 ? (
          <EmptyState title="No workflows yet">{canWrite ? 'Create one above — for example, a task for the team whenever a lead is captured.' : 'An owner or admin can create workflows.'}</EmptyState>
        ) : (
          <ul className="divide-y divide-line-soft">
            {workflows.map((workflow) => (
              <li key={workflow.id} className="px-5 py-4">
                <div className="flex flex-wrap items-start gap-x-3 gap-y-2">
                  <div className="min-w-0 flex-1 basis-64">
                    <p className="font-medium">{workflow.name}</p>
                    <p className="mt-0.5 text-xs text-muted">
                      {TRIGGER_LABELS[workflow.trigger] ?? workflow.trigger} → {ACTION_LABELS[workflow.action] ?? workflow.action}
                    </p>
                  </div>
                  {workflow.requiresApproval && <Badge>Needs approval</Badge>}
                  <StatusBadge status={workflow.enabled ? 'enabled' : 'disabled'} />
                </div>
                <p className="mt-3 whitespace-pre-wrap rounded-lg border border-line-soft bg-paper/60 p-3 text-sm">{workflow.template}</p>
                <div className="mt-3 flex flex-wrap items-end gap-2">
                  {canRun && workflow.enabled && (
                    <>
                      <label className="min-w-0 flex-1 basis-56">
                        <span className="mb-1 block text-xs font-medium text-muted">Input for {'{{input}}'} (optional)</span>
                        <Input value={inputs[workflow.id] ?? ''} onChange={(event) => setInputs({ ...inputs, [workflow.id]: event.target.value })} maxLength={2000} />
                      </label>
                      <Button variant="secondary" busy={isPending(`run-${workflow.id}`)} onClick={() => runNow(workflow)}>
                        Run now
                      </Button>
                    </>
                  )}
                  {canWrite && (
                    <>
                      <Button variant="ghost" busy={isPending(`toggle-${workflow.id}`)} onClick={() => act(`toggle-${workflow.id}`, () => api('PATCH', `/workflows/${workflow.id}`, { enabled: !workflow.enabled }))}>
                        {workflow.enabled ? 'Disable' : 'Enable'}
                      </Button>
                      <Button
                        variant="danger"
                        busy={isPending(`delete-${workflow.id}`)}
                        onClick={() => window.confirm(`Delete the workflow “${workflow.name}”? Its run history is removed too.`) && act(`delete-${workflow.id}`, () => api('DELETE', `/workflows/${workflow.id}`))}
                      >
                        Delete
                      </Button>
                    </>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card>
        <CardHeader title="Recent runs" description={queueMode === 'bullmq' ? 'Jobs run on the background worker (Redis queue).' : 'Jobs run immediately inside the web process (inline mode).'} />
        {runs.length === 0 ? (
          <EmptyState title="No runs yet" />
        ) : (
          <ul className="divide-y divide-line-soft">
            {runs.map((item) => (
              <li key={item.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-5 py-3 text-sm">
                <span className="min-w-0 flex-1 basis-48 font-medium">{item.workflowName}</span>
                <span className="text-xs text-muted">
                  {TRIGGER_LABELS[item.trigger] ?? item.trigger} · {timeAgo(item.createdAt)}
                </span>
                {item.taskId && (
                  <Link href="/app/tasks" className="text-xs font-medium text-brand hover:underline">
                    Task created
                  </Link>
                )}
                <StatusBadge status={item.status} />
                {item.error && <p className="basis-full text-xs text-danger">{item.error}</p>}
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
