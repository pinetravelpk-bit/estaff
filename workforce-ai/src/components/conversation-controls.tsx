'use client';

import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { api } from '@/lib/api-client';
import { useAction } from '@/lib/use-action';
import { Button, Notice, Textarea } from './ui';

export function ConversationControls({ conversationId, status, canWrite }: { conversationId: string; status: string; canWrite: boolean }) {
  const router = useRouter();
  const { run, error, isPending, pending } = useAction();
  const [reply, setReply] = useState('');

  async function handover(action: 'take_over' | 'return_to_ai' | 'close') {
    if (action === 'close' && !window.confirm('Close this conversation? It cannot be reopened.')) return;
    const done = await run(action, () => api('POST', `/conversations/${conversationId}/handover`, { action }).then(() => true));
    if (done) router.refresh();
  }

  async function send(event: FormEvent) {
    event.preventDefault();
    const done = await run('reply', () => api('POST', `/conversations/${conversationId}/messages`, { content: reply }).then(() => true));
    if (done) {
      setReply('');
      router.refresh();
    }
  }

  if (!canWrite) return null;
  return (
    <div className="border-t border-line-soft p-4">
      {error && <Notice tone="danger" title={error} className="mb-3" />}
      {status === 'human' && (
        <form onSubmit={send} className="mb-3 flex items-end gap-2">
          <label className="flex-1">
            <span className="sr-only">Reply as a team member</span>
            <Textarea rows={2} value={reply} onChange={(event) => setReply(event.target.value)} maxLength={4000} placeholder="Reply as a team member…" />
          </label>
          <Button type="submit" busy={isPending('reply')} disabled={!reply.trim()}>
            Send reply
          </Button>
        </form>
      )}
      <div className="flex flex-wrap gap-2">
        {status === 'open' && (
          <Button variant="secondary" busy={isPending('take_over')} disabled={pending !== null} onClick={() => handover('take_over')}>
            Take over from the AI
          </Button>
        )}
        {status === 'human' && (
          <Button variant="secondary" busy={isPending('return_to_ai')} disabled={pending !== null} onClick={() => handover('return_to_ai')}>
            Return to the AI employee
          </Button>
        )}
        {status !== 'closed' && (
          <Button variant="ghost" busy={isPending('close')} disabled={pending !== null} onClick={() => handover('close')}>
            Close conversation
          </Button>
        )}
        {status === 'closed' && <p className="text-sm text-muted">This conversation is closed.</p>}
      </div>
    </div>
  );
}
