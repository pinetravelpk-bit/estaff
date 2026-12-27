'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { ChatPanel } from './chat-panel';
import { Card, CardHeader, Select } from './ui';

export function NewConversation({ agents }: { agents: Array<{ id: string; name: string }> }) {
  const router = useRouter();
  const [agentId, setAgentId] = useState(agents[0]?.id ?? '');
  const agent = agents.find((item) => item.id === agentId);
  if (!agent) return null;
  return (
    <Card>
      <CardHeader
        title="Start a live conversation"
        description="You play the customer. This is the internal channel — a public website widget is not built yet."
        action={
          <label>
            <span className="sr-only">AI employee</span>
            <Select value={agentId} onChange={(event) => setAgentId(event.target.value)} className="w-56">
              {agents.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </Select>
          </label>
        }
      />
      <ChatPanel agentId={agent.id} agentName={agent.name} mode="live" onTurn={() => router.refresh()} />
    </Card>
  );
}
