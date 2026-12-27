import type { ActionOutcome, Citation } from '@/server/conversations';
import { Badge, cx, type Tone } from './ui';

export type ChatMessage = {
  id: string;
  role: string;
  content: string;
  citations?: Citation[];
  actions?: ActionOutcome[];
  mode?: string | null;
  authorName?: string | null;
  streaming?: boolean;
};

const OUTCOME: Record<ActionOutcome['outcome'], { tone: Tone; label: string }> = {
  executed: { tone: 'ok', label: 'Done' },
  awaiting_approval: { tone: 'warn', label: 'Needs approval' },
  simulated: { tone: 'neutral', label: 'Sandbox only' },
  failed: { tone: 'danger', label: 'Failed' },
};

export function MessageBubble({ message, agentName }: { message: ChatMessage; agentName: string }) {
  const isUser = message.role === 'user';
  const isOperator = message.role === 'operator';
  const who = isUser ? 'Customer' : isOperator ? `${message.authorName ?? 'Team member'} (team)` : agentName;
  const citations = dedupe(message.citations ?? []);
  return (
    <div data-message={message.role} className={cx('flex flex-col', isUser ? 'items-end' : 'items-start')}>
      <span className="mb-1 px-1 text-xs text-muted">{who}</span>
      <div
        className={cx(
          'max-w-[92%] rounded-2xl px-4 py-2.5 text-[15px] sm:max-w-[80%]',
          isUser ? 'rounded-br-md bg-ink text-white' : isOperator ? 'rounded-bl-md border border-warn/30 bg-warn-soft text-ink' : 'rounded-bl-md border border-line bg-surface text-ink',
        )}
      >
        <p className={cx('prose-answer', message.streaming && 'caret')}>{message.content || (message.streaming ? '' : '…')}</p>
        {(citations.length > 0 || (message.actions?.length ?? 0) > 0) && (
          <div className="mt-2.5 space-y-2 border-t border-line-soft pt-2.5">
            {citations.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-xs text-muted">Sources:</span>
                {citations.map((citation) => (
                  <Badge key={citation.sourceId} tone="brand">
                    {citation.title}
                  </Badge>
                ))}
              </div>
            )}
            {message.actions?.map((action, index) => (
              <div key={index} className="flex flex-wrap items-start gap-2 text-sm">
                <Badge tone={OUTCOME[action.outcome].tone}>{OUTCOME[action.outcome].label}</Badge>
                <span className="min-w-0 flex-1 text-ink-soft">{action.summary}</span>
              </div>
            ))}
          </div>
        )}
      </div>
      {message.role === 'assistant' && message.mode === 'offline' && !message.streaming && (
        <span className="mt-1 px-1 text-[11px] text-faint">Offline mode — quoted from approved knowledge, not generated</span>
      )}
      {message.role === 'assistant' && message.mode === 'unavailable' && <span className="mt-1 px-1 text-[11px] text-danger">The AI model could not be reached</span>}
    </div>
  );
}

function dedupe(citations: Citation[]) {
  const seen = new Set<string>();
  return citations.filter((citation) => (seen.has(citation.sourceId) ? false : (seen.add(citation.sourceId), true)));
}
