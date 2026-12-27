'use client';

import Link from 'next/link';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { streamChat } from '@/lib/api-client';
import type { ChatResult } from '@/server/engine/chat';
import { MessageBubble, type ChatMessage } from './messages';
import { Button, Notice, Textarea } from './ui';

type Props = {
  agentId: string;
  agentName: string;
  mode: 'sandbox' | 'live';
  suggestions?: string[];
  /** Called after each completed turn (for refreshing counts elsewhere on the page). */
  onTurn?: () => void;
};

export function ChatPanel({ agentId, agentName, mode, suggestions = [], onTurn }: Props) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [conversationId, setConversationId] = useState<string | undefined>();
  const [status, setStatus] = useState('open');
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }, [messages]);

  // Switching between sandbox and live starts a fresh conversation.
  useEffect(() => reset(), [mode, agentId]);

  function reset() {
    setMessages([]);
    setConversationId(undefined);
    setStatus('open');
    setError(null);
  }

  async function send(text: string) {
    const message = text.trim();
    if (!message || busy) return;
    setBusy(true);
    setError(null);
    setInput('');
    const replyId = `pending-${Date.now()}`;
    setMessages((current) => [...current, { id: `user-${Date.now()}`, role: 'user', content: message }, { id: replyId, role: 'assistant', content: '', streaming: true }]);
    const update = (patch: Partial<ChatMessage> | ((message: ChatMessage) => Partial<ChatMessage>)) =>
      setMessages((current) => current.map((item) => (item.id === replyId ? { ...item, ...(typeof patch === 'function' ? patch(item) : patch) } : item)));
    try {
      const result = await streamChat<ChatResult>(
        `/agents/${agentId}/${mode === 'sandbox' ? 'test' : 'chat'}`,
        { message, conversationId },
        { onMeta: (meta) => setConversationId(meta.conversationId), onDelta: (piece) => update((item) => ({ content: item.content + piece })) },
      );
      update({ content: result.answer, citations: result.citations, actions: result.actions, mode: result.mode, streaming: false });
      setConversationId(result.conversationId);
      setStatus(result.conversationStatus);
      onTurn?.();
    } catch (caught) {
      setMessages((current) => current.filter((item) => item.id !== replyId));
      setError(caught instanceof Error ? caught.message : 'Something went wrong. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  const submit = (event: FormEvent) => {
    event.preventDefault();
    void send(input);
  };
  const locked = status !== 'open';

  return (
    <div className="flex h-[min(70dvh,640px)] min-h-[420px] flex-col">
      <div className="flex-1 space-y-4 overflow-y-auto px-4 py-4 sm:px-5" role="log" aria-live="polite" aria-label={`Conversation with ${agentName}`}>
        {messages.length === 0 && (
          <div className="flex h-full flex-col items-center justify-center text-center">
            <p className="font-medium">{mode === 'sandbox' ? 'Sandbox test' : 'Live conversation'}</p>
            <p className="mt-1 max-w-sm text-sm text-muted">
              {mode === 'sandbox'
                ? 'Type as a customer would. The latest saved configuration is used and no leads, appointments or tasks are written.'
                : 'Type as a customer would. The published configuration is used, and enabled tools really run under their approval rules.'}
            </p>
            {suggestions.length > 0 && (
              <div className="mt-4 flex flex-wrap justify-center gap-2">
                {suggestions.map((suggestion) => (
                  <button key={suggestion} type="button" onClick={() => send(suggestion)} className="rounded-full border border-line bg-surface px-3 py-1.5 text-sm text-ink-soft hover:border-ink/40">
                    {suggestion}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
        {messages.map((message) => (
          <MessageBubble key={message.id} message={message} agentName={agentName} />
        ))}
        <div ref={endRef} />
      </div>

      {error && <Notice tone="danger" title={error} className="mx-4 mb-3 sm:mx-5" />}
      {locked && conversationId && (
        <Notice tone="warn" className="mx-4 mb-3 sm:mx-5" title={status === 'human' ? 'A team member now has this conversation' : 'This conversation is closed'}>
          The AI employee is paused here.{' '}
          <Link href={`/app/conversations/${conversationId}`} className="font-medium text-brand underline">
            Open it in the inbox
          </Link>{' '}
          or start a new one.
        </Notice>
      )}

      <form onSubmit={submit} className="flex items-end gap-2 border-t border-line-soft p-3 sm:p-4">
        <label className="flex-1">
          <span className="sr-only">Message</span>
          <Textarea
            value={input}
            onChange={(event) => setInput(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter' && !event.shiftKey) {
                event.preventDefault();
                void send(input);
              }
            }}
            rows={1}
            maxLength={4000}
            placeholder={locked ? 'Start a new conversation to continue' : 'Type a customer message…'}
            disabled={locked}
            className="max-h-32 min-h-10 resize-none"
          />
        </label>
        <Button type="submit" busy={busy} disabled={!input.trim() || locked}>
          Send
        </Button>
        {messages.length > 0 && (
          <Button variant="ghost" onClick={reset} disabled={busy}>
            New
          </Button>
        )}
      </form>
    </div>
  );
}
