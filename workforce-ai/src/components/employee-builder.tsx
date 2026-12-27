'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';
import { api } from '@/lib/api-client';
import { formatDateTime } from '@/lib/format';
import { useAction } from '@/lib/use-action';
import type { AgentConfig, ToolId } from '@/server/agents';
import { ChatPanel } from './chat-panel';
import { Avatar, Badge, Button, Card, CardHeader, cx, Field, Input, Notice, Select, StatusBadge, Textarea, Toggle } from './ui';

type Agent = {
  id: string;
  name: string;
  department: string;
  status: string;
  config: AgentConfig;
  currentVersion: number;
  publishedVersion: number | null;
  hasUnpublishedChanges: boolean;
};
type Source = { id: string; title: string; status: string; visibility: string };
type Version = { id: string; version: number; note: string; createdAt: string | Date; createdByName: string | null };
type Tool = { id: ToolId; title: string; description: string };

const TABS = [
  { id: 'setup', label: 'Role & instructions' },
  { id: 'access', label: 'Knowledge & tools' },
  { id: 'test', label: 'Test' },
  { id: 'versions', label: 'Versions' },
] as const;
type TabId = (typeof TABS)[number]['id'];

const DEPARTMENTS = ['Operations', 'Sales', 'Support', 'HR', 'Marketing', 'Hospitality', 'IT', 'Finance'];

export function EmployeeBuilder({ agent, sources, versions, tools, canEdit, canChat }: { agent: Agent; sources: Source[]; versions: Version[]; tools: Tool[]; canEdit: boolean; canChat: boolean }) {
  const router = useRouter();
  const { run, error, isPending, pending } = useAction();
  const [tab, setTab] = useState<TabId>('setup');
  const [form, setForm] = useState<AgentConfig>(agent.config);
  const [saved, setSaved] = useState<string | null>(null);
  const [chatMode, setChatMode] = useState<'sandbox' | 'live'>(canEdit ? 'sandbox' : 'live');

  // After a save or restore the server sends the stored configuration; start the form from it again.
  useEffect(() => setForm(agent.config), [agent.currentVersion]); // eslint-disable-line react-hooks/exhaustive-deps

  const dirty = useMemo(() => JSON.stringify(form) !== JSON.stringify(agent.config), [form, agent.config]);
  const set = <K extends keyof AgentConfig>(key: K, value: AgentConfig[K]) => {
    setSaved(null);
    setForm((current) => ({ ...current, [key]: value }));
  };
  const setTool = (id: ToolId, patch: Partial<AgentConfig['tools'][ToolId]>) => set('tools', { ...form.tools, [id]: { ...form.tools[id], ...patch } });

  async function save() {
    const result = await run('save', () => api<{ version: number }>('PATCH', `/agents/${agent.id}`, form));
    if (result) {
      setSaved(`Saved as version ${result.version}.${agent.status === 'active' ? ' Publish it to use it in live conversations.' : ''}`);
      router.refresh();
    }
  }

  async function lifecycle(action: 'deploy' | 'pause' | 'archive') {
    if (action === 'archive' && !window.confirm(`Archive ${agent.name}? It stops answering and frees a plan slot. Its conversations are kept.`)) return;
    const done = await run(action, () => api('POST', `/agents/${agent.id}/${action}`, {}).then(() => true));
    if (!done) return;
    if (action === 'archive') router.push('/app/employees');
    else router.refresh();
  }

  async function rollback(version: Version) {
    if (!window.confirm(`Restore version ${version.version}? It is copied forward as a new version${agent.status === 'active' ? ' and published immediately' : ''}.`)) return;
    const done = await run(`rollback-${version.id}`, () => api('POST', `/agents/${agent.id}/rollback`, { versionId: version.id }).then(() => true));
    if (done) router.refresh();
  }

  const readySources = sources.filter((source) => source.status === 'ready');
  const scopeIds = new Set(form.knowledgeScope.sourceIds);
  const disabled = !canEdit;

  return (
    <>
      <div className="mb-5 flex flex-wrap items-start gap-4">
        <Avatar name={agent.name} department={agent.department} size="lg" />
        <div className="min-w-0 flex-1">
          <p className="text-sm text-muted">
            <Link href="/app/employees" className="hover:text-brand">AI employees</Link> <span aria-hidden="true">/</span>
          </p>
          <h1 className="truncate text-2xl font-semibold tracking-tight sm:text-[1.75rem]">{agent.name}</h1>
          <div className="mt-1.5 flex flex-wrap items-center gap-2 text-sm text-muted">
            <StatusBadge status={agent.status} />
            <span>
              Saved v{agent.currentVersion}
              {agent.publishedVersion !== null && ` · Live v${agent.publishedVersion}`}
            </span>
            {agent.hasUnpublishedChanges && <Badge tone="warn">Unpublished changes</Badge>}
          </div>
        </div>
        {canEdit && (
          <div className="flex basis-full flex-wrap gap-2 sm:basis-auto">
            {agent.status === 'draft' && <Button busy={isPending('deploy')} disabled={dirty || pending !== null} onClick={() => lifecycle('deploy')}>Activate</Button>}
            {agent.status === 'paused' && <Button busy={isPending('deploy')} disabled={dirty || pending !== null} onClick={() => lifecycle('deploy')}>Resume</Button>}
            {agent.status === 'active' && agent.hasUnpublishedChanges && <Button busy={isPending('deploy')} disabled={dirty || pending !== null} onClick={() => lifecycle('deploy')}>Publish changes</Button>}
            {agent.status === 'active' && <Button variant="secondary" busy={isPending('pause')} disabled={pending !== null} onClick={() => lifecycle('pause')}>Pause</Button>}
            <Button variant="danger" busy={isPending('archive')} disabled={pending !== null} onClick={() => lifecycle('archive')}>Archive</Button>
          </div>
        )}
      </div>

      {error && <Notice tone="danger" title={error} className="mb-4" />}
      {saved && !dirty && <Notice tone="ok" title={saved} className="mb-4" />}
      {!canEdit && <Notice tone="info" title="View only" className="mb-4">Your role can view this employee but not change it.</Notice>}

      <div role="tablist" aria-label="Employee settings" className="mb-5 flex gap-1 overflow-x-auto border-b border-line">
        {TABS.map((item) => (
          <button
            key={item.id}
            role="tab"
            type="button"
            id={`tab-${item.id}`}
            aria-selected={tab === item.id}
            aria-controls={`panel-${item.id}`}
            onClick={() => setTab(item.id)}
            className={cx('-mb-px whitespace-nowrap border-b-2 px-3.5 py-2.5 text-sm font-medium', tab === item.id ? 'border-brand text-brand' : 'border-transparent text-muted hover:text-ink')}
          >
            {item.label}
          </button>
        ))}
      </div>

      <div role="tabpanel" id={`panel-${tab}`} aria-labelledby={`tab-${tab}`}>
        {tab === 'setup' && (
          <Card>
            <CardHeader title="Role & instructions" description="Who this employee is and how it should behave." />
            <div className="grid gap-5 p-5 sm:grid-cols-2">
              <Field label="Display name">
                <Input value={form.name} onChange={(event) => set('name', event.target.value)} maxLength={80} disabled={disabled} />
              </Field>
              <Field label="Department">
                <Select value={form.department} onChange={(event) => set('department', event.target.value)} disabled={disabled}>
                  {[...new Set([form.department, ...DEPARTMENTS])].map((department) => <option key={department}>{department}</option>)}
                </Select>
              </Field>
              <Field label="Job description" className="sm:col-span-2" hint="One or two sentences. Shown to your team and given to the model.">
                <Textarea rows={2} value={form.description} onChange={(event) => set('description', event.target.value)} maxLength={1500} disabled={disabled} />
              </Field>
              <Field
                label="Instructions"
                className="sm:col-span-2"
                hint="What to do, and what never to do. Business facts must come from the knowledge base, not from here. In offline mode instructions are stored but not interpreted — the employee quotes matching knowledge."
              >
                <Textarea rows={10} value={form.instructions} onChange={(event) => set('instructions', event.target.value)} maxLength={6000} disabled={disabled} className="font-mono text-[13px]" />
              </Field>
              <Field label="Language">
                <Input value={form.language} onChange={(event) => set('language', event.target.value)} maxLength={40} disabled={disabled} />
              </Field>
              <Field label="Tone">
                <Select value={form.tone} onChange={(event) => set('tone', event.target.value as AgentConfig['tone'])} disabled={disabled}>
                  <option value="professional">Professional</option>
                  <option value="friendly">Friendly</option>
                  <option value="concise">Concise</option>
                </Select>
              </Field>
              <Field label="Handover message" className="sm:col-span-2" hint="What the customer is told when the conversation is passed to your team.">
                <Input value={form.handoverMessage} onChange={(event) => set('handoverMessage', event.target.value)} maxLength={300} disabled={disabled} />
              </Field>
            </div>
          </Card>
        )}

        {tab === 'access' && (
          <div className="space-y-5">
            <Card>
              <CardHeader title="Knowledge scope" description="Which approved sources this employee may answer from." />
              <div className="space-y-4 p-5">
                <fieldset className="space-y-2" disabled={disabled}>
                  <legend className="sr-only">Knowledge scope</legend>
                  {(['all', 'selected'] as const).map((mode) => (
                    <label key={mode} className="flex items-start gap-3">
                      <input type="radio" name="scope" className="mt-1 h-4 w-4 accent-[#2438d6]" checked={form.knowledgeScope.mode === mode} onChange={() => set('knowledgeScope', { ...form.knowledgeScope, mode })} />
                      <span>
                        <span className="block text-sm font-medium">{mode === 'all' ? 'All sources in the knowledge base' : 'Only the sources I select'}</span>
                        <span className="block text-sm text-muted">{mode === 'all' ? 'Includes sources added later.' : 'Anything not ticked is invisible to this employee.'}</span>
                      </span>
                    </label>
                  ))}
                </fieldset>
                {form.knowledgeScope.mode === 'selected' &&
                  (readySources.length === 0 ? (
                    <Notice tone="warn" title="No ready sources yet">
                      Add knowledge first. <Link href="/app/knowledge" className="font-medium text-brand underline">Open the knowledge base</Link>
                    </Notice>
                  ) : (
                    <ul className="divide-y divide-line-soft rounded-lg border border-line">
                      {readySources.map((source) => (
                        <li key={source.id}>
                          <label className="flex items-center gap-3 px-4 py-2.5">
                            <input
                              type="checkbox"
                              className="h-4 w-4 accent-[#2438d6]"
                              checked={scopeIds.has(source.id)}
                              disabled={disabled}
                              onChange={(event) => {
                                const next = new Set(scopeIds);
                                if (event.target.checked) next.add(source.id);
                                else next.delete(source.id);
                                set('knowledgeScope', { mode: 'selected', sourceIds: [...next] });
                              }}
                            />
                            <span className="flex-1 text-sm">{source.title}</span>
                            <Badge>{source.visibility}</Badge>
                          </label>
                        </li>
                      ))}
                    </ul>
                  ))}
              </div>
            </Card>

            <Card>
              <CardHeader title="Tools" description="The only things this employee can do besides answering. Each one writes an internal record; none sends a message or contacts an outside system." />
              <ul className="divide-y divide-line-soft">
                {tools.map((tool) => {
                  const setting = form.tools[tool.id];
                  return (
                    <li key={tool.id} className="grid gap-3 px-5 py-4 sm:grid-cols-[1fr_auto] sm:items-center">
                      <Toggle checked={setting.enabled} onChange={(enabled) => setTool(tool.id, { enabled })} label={tool.title} description={tool.description} disabled={disabled} />
                      {tool.id !== 'request_handover' && (
                        <label className="block sm:w-56">
                          <span className="sr-only">Approval rule for {tool.title}</span>
                          <Select value={setting.approval} disabled={disabled || !setting.enabled} onChange={(event) => setTool(tool.id, { approval: event.target.value as 'auto' | 'required' })}>
                            <option value="required">A person approves first</option>
                            <option value="auto">Runs on its own</option>
                          </Select>
                        </label>
                      )}
                    </li>
                  );
                })}
              </ul>
              <p className="border-t border-line-soft px-5 py-3 text-xs text-muted">
                Tool proposals are made by fixed rules (an email address, a phone number, a date and time, a request for a person) — not by a language model — so they behave the same way every time.
              </p>
            </Card>
          </div>
        )}

        {tab === 'test' && (
          <Card>
            <CardHeader
              title="Test conversation"
              description={chatMode === 'sandbox' ? `Uses saved version ${agent.currentVersion}. Nothing is written except the transcript.` : `Uses live version ${agent.publishedVersion ?? '—'}. Enabled tools really run.`}
              action={
                <div className="inline-flex rounded-lg border border-line p-0.5" role="group" aria-label="Chat mode">
                  {(['sandbox', 'live'] as const).map((mode) => {
                    const allowed = mode === 'sandbox' ? canEdit : canChat;
                    return (
                      <button
                        key={mode}
                        type="button"
                        disabled={!allowed}
                        aria-pressed={chatMode === mode}
                        onClick={() => setChatMode(mode)}
                        className={cx('rounded-md px-3 py-1.5 text-sm font-medium disabled:opacity-40', chatMode === mode ? 'bg-ink text-white' : 'text-muted hover:text-ink')}
                      >
                        {mode === 'sandbox' ? 'Sandbox' : 'Live'}
                      </button>
                    );
                  })}
                </div>
              }
            />
            {dirty && <Notice tone="warn" title="You have unsaved changes" className="m-4">Save first — the test uses the last saved version.</Notice>}
            {chatMode === 'live' && agent.status !== 'active' ? (
              <div className="p-8 text-center">
                <p className="font-medium">This employee is {agent.status}</p>
                <p className="mx-auto mt-1 max-w-sm text-sm text-muted">Live conversations need an active employee. {canEdit ? 'Use the sandbox, or activate it first.' : 'Ask an admin to activate it.'}</p>
              </div>
            ) : (
              <ChatPanel
                agentId={agent.id}
                agentName={agent.name}
                mode={chatMode}
                suggestions={['What are your opening hours?', "I'm Sara, my number is 0300 1234567", 'Can I speak to a person?']}
                onTurn={() => router.refresh()}
              />
            )}
          </Card>
        )}

        {tab === 'versions' && (
          <Card>
            <CardHeader title="Version history" description="Every save is kept. Restoring copies an old version forward; history is never rewritten." />
            <ul className="divide-y divide-line-soft">
              {versions.map((version) => (
                <li key={version.id} className="flex flex-wrap items-center gap-3 px-5 py-3">
                  <span className="w-12 font-mono text-sm font-semibold">v{version.version}</span>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium">{version.note || 'Edited'}</p>
                    <p className="text-xs text-muted">
                      {formatDateTime(version.createdAt)}
                      {version.createdByName ? ` · ${version.createdByName}` : ''}
                    </p>
                  </div>
                  {version.version === agent.publishedVersion && <Badge tone="ok">Live</Badge>}
                  {version.version === agent.currentVersion && <Badge tone="brand">Latest saved</Badge>}
                  {canEdit && version.version !== agent.currentVersion && (
                    <Button variant="secondary" size="sm" busy={isPending(`rollback-${version.id}`)} onClick={() => rollback(version)}>
                      Restore
                    </Button>
                  )}
                </li>
              ))}
            </ul>
          </Card>
        )}
      </div>

      {canEdit && (tab === 'setup' || tab === 'access') && (
        <div className="sticky bottom-0 -mx-4 mt-5 flex flex-wrap items-center justify-end gap-3 border-t border-line bg-paper/95 px-4 py-3 backdrop-blur sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8">
          <span className="mr-auto text-sm text-muted">{dirty ? 'Unsaved changes' : 'All changes saved'}</span>
          <Button variant="ghost" disabled={!dirty || pending !== null} onClick={() => setForm(agent.config)}>
            Discard
          </Button>
          <Button busy={isPending('save')} disabled={!dirty || pending !== null} onClick={save}>
            Save as new version
          </Button>
        </div>
      )}
    </>
  );
}
