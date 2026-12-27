'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { api } from '@/lib/api-client';
import { timeAgo } from '@/lib/format';
import { useAction } from '@/lib/use-action';
import { Badge, Button, Card, EmptyState, Input, Notice, StatusBadge } from './ui';

type Task = {
  id: string;
  kind: string;
  title: string;
  details: string;
  status: string;
  result: unknown;
  conversationId: string | null;
  decisionNote: string;
  decidedByName: string | null;
  decidedAt: string | Date | null;
  createdAt: string | Date;
};

const KIND_LABELS: Record<string, string> = { tool_action: 'Employee action', workflow_task: 'Workflow task', workflow_draft: 'Draft message' };
const FILTERS = [
  { id: 'open', label: 'Needs attention', statuses: ['awaiting_approval', 'pending', 'failed', 'executing'] },
  { id: 'done', label: 'Finished', statuses: ['completed', 'rejected', 'cancelled'] },
] as const;

function resultText(result: unknown): { tone: 'ok' | 'danger' | 'info'; text: string } | null {
  if (!result || typeof result !== 'object') return null;
  const value = result as Record<string, unknown>;
  if (typeof value.error === 'string') return { tone: 'danger', text: value.error };
  if (typeof value.note === 'string') return { tone: 'info', text: value.note };
  if (typeof value.summary === 'string') return { tone: 'ok', text: `${value.summary}${value.verified ? ' — checked against the saved record.' : ''}` };
  return null;
}

export function TaskList({ tasks, canDecide }: { tasks: Task[]; canDecide: boolean }) {
  const router = useRouter();
  const { run, error, isPending, pending } = useAction();
  const [filter, setFilter] = useState<(typeof FILTERS)[number]['id']>('open');
  const [notes, setNotes] = useState<Record<string, string>>({});
  const statuses: readonly string[] = FILTERS.find((item) => item.id === filter)!.statuses;
  const visible = tasks.filter((task) => statuses.includes(task.status));

  async function decide(task: Task, decision: 'approve' | 'reject' | 'retry' | 'complete' | 'cancel') {
    const done = await run(`${decision}-${task.id}`, () => api('POST', `/tasks/${task.id}/${decision}`, { note: notes[task.id] ?? '' }).then(() => true));
    // Refresh either way: after a conflict the list should show what the other person decided.
    router.refresh();
    if (done) setNotes((current) => ({ ...current, [task.id]: '' }));
  }

  return (
    <div className="space-y-4">
      <div role="tablist" aria-label="Filter tasks" className="inline-flex rounded-lg border border-line bg-surface p-1">
        {FILTERS.map((item) => {
          const count = tasks.filter((task) => (item.statuses as readonly string[]).includes(task.status)).length;
          return (
            <button
              key={item.id}
              role="tab"
              aria-selected={filter === item.id}
              onClick={() => setFilter(item.id)}
              className={`rounded-md px-3 py-1.5 text-sm font-medium focus-visible:outline-2 focus-visible:outline-brand ${filter === item.id ? 'bg-ink text-white' : 'text-muted hover:text-ink'}`}
            >
              {item.label} <span className="tabular-nums opacity-70">{count}</span>
            </button>
          );
        })}
      </div>
      {error && <Notice tone="danger" title={error} />}
      {visible.length === 0 ? (
        <Card>
          <EmptyState title={filter === 'open' ? 'Nothing is waiting for you' : 'No finished tasks yet'}>
            {filter === 'open' ? 'When an employee proposes an action that needs approval, or a workflow creates a task, it appears here.' : 'Approved, rejected and cancelled tasks are kept here.'}
          </EmptyState>
        </Card>
      ) : (
        <ul className="space-y-3">
          {visible.map((task) => {
            const result = resultText(task.result);
            return (
              <li key={task.id}>
                <Card className="p-5">
                  <div className="flex flex-wrap items-start gap-x-3 gap-y-2">
                    <div className="min-w-0 flex-1 basis-64">
                      <p className="font-medium">{task.title}</p>
                      <p className="mt-0.5 text-xs text-muted">
                        {KIND_LABELS[task.kind] ?? task.kind} · created {timeAgo(task.createdAt)}
                        {task.conversationId && (
                          <>
                            {' · '}
                            <Link href={`/app/conversations/${task.conversationId}`} className="font-medium text-brand hover:underline">
                              View conversation
                            </Link>
                          </>
                        )}
                      </p>
                    </div>
                    {task.kind === 'workflow_draft' && <Badge>Never sent automatically</Badge>}
                    <StatusBadge status={task.status} />
                  </div>
                  {task.details && <p className="mt-3 whitespace-pre-wrap rounded-lg border border-line-soft bg-paper/60 p-3 text-sm">{task.details}</p>}
                  {result && <Notice tone={result.tone} className="mt-3">{result.text}</Notice>}
                  {task.decidedByName && (
                    <p className="mt-3 text-xs text-muted">
                      Decided by {task.decidedByName}
                      {task.decidedAt ? ` ${timeAgo(task.decidedAt)}` : ''}
                      {task.decisionNote ? ` — “${task.decisionNote}”` : ''}
                    </p>
                  )}
                  {canDecide && task.status === 'awaiting_approval' && (
                    <div className="mt-4 flex flex-wrap items-end gap-2">
                      <label className="min-w-0 flex-1 basis-56">
                        <span className="mb-1 block text-xs font-medium text-muted">Note (optional)</span>
                        <Input value={notes[task.id] ?? ''} onChange={(event) => setNotes({ ...notes, [task.id]: event.target.value })} maxLength={500} placeholder="Why you approved or rejected" />
                      </label>
                      <Button busy={isPending(`approve-${task.id}`)} disabled={pending !== null} onClick={() => decide(task, 'approve')}>
                        Approve
                      </Button>
                      <Button variant="secondary" busy={isPending(`reject-${task.id}`)} disabled={pending !== null} onClick={() => decide(task, 'reject')}>
                        Reject
                      </Button>
                    </div>
                  )}
                  {canDecide && task.status === 'pending' && (
                    <div className="mt-4 flex flex-wrap gap-2">
                      <Button busy={isPending(`complete-${task.id}`)} disabled={pending !== null} onClick={() => decide(task, 'complete')}>
                        Mark as done
                      </Button>
                      <Button variant="ghost" busy={isPending(`cancel-${task.id}`)} disabled={pending !== null} onClick={() => decide(task, 'cancel')}>
                        Cancel task
                      </Button>
                    </div>
                  )}
                  {canDecide && task.status === 'failed' && (
                    <div className="mt-4">
                      <Button variant="secondary" busy={isPending(`retry-${task.id}`)} disabled={pending !== null} onClick={() => decide(task, 'retry')}>
                        Try again
                      </Button>
                    </div>
                  )}
                </Card>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
