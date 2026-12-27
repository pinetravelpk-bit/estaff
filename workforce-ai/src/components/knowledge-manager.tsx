'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { api } from '@/lib/api-client';
import { plural, timeAgo } from '@/lib/format';
import { useAction } from '@/lib/use-action';
import { Badge, Button, Card, CardHeader, EmptyState, Field, Input, Notice, Select, StatusBadge, Textarea } from './ui';

type Source = {
  id: string;
  title: string;
  kind: string;
  visibility: string;
  status: string;
  version: number;
  chunkCount: number;
  flaggedChunks: number;
  embeddingModel: string | null;
  error: string | null;
  chars: number;
  updatedAt: string | Date;
};
type Hit = { sourceId: string; title: string; score: number; excerpt: string };

const MAX_FILE_BYTES = 200_000;

export function KnowledgeManager({ sources, canEdit, staleAfterDays, semantic }: { sources: Source[]; canEdit: boolean; staleAfterDays: number; semantic: boolean }) {
  const router = useRouter();
  const { run, error, setError, isPending } = useAction();
  const [form, setForm] = useState({ title: '', content: '', visibility: 'internal', kind: 'text' as 'text' | 'file' });
  const [query, setQuery] = useState('');
  const [hits, setHits] = useState<Hit[] | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  // While a background job is still indexing, check again every two seconds.
  const working = sources.some((source) => source.status === 'pending' || source.status === 'processing');
  useEffect(() => {
    if (!working) return;
    const timer = setInterval(() => router.refresh(), 2000);
    return () => clearInterval(timer);
  }, [working, router]);

  async function pickFile(file: File | undefined) {
    if (!file) return;
    if (!/\.(txt|md|markdown|csv)$/i.test(file.name)) return setError('Only plain text files (.txt, .md, .csv) can be imported for now. PDF and Word import is not built yet.');
    if (file.size > MAX_FILE_BYTES) return setError('That file is larger than 200 KB. Split it into smaller documents.');
    const content = await file.text();
    setError(null);
    setForm((current) => ({ ...current, kind: 'file', content, title: current.title || file.name.replace(/\.[^.]+$/, '') }));
  }

  async function add(event: FormEvent) {
    event.preventDefault();
    const created = await run('add', () => api('POST', '/knowledge/sources', form));
    if (created) {
      setForm({ title: '', content: '', visibility: 'internal', kind: 'text' });
      if (fileRef.current) fileRef.current.value = '';
      router.refresh();
    }
  }

  async function act(key: string, action: () => Promise<unknown>) {
    const done = await run(key, () => action().then(() => true));
    if (done) router.refresh();
  }

  async function search(event: FormEvent) {
    event.preventDefault();
    const result = await run('search', () => api<Hit[]>('POST', '/knowledge/search', { query }));
    if (result) setHits(result);
  }

  return (
    <div className="space-y-5">
      {error && <Notice tone="danger" title={error} />}

      {canEdit && (
        <Card>
          <CardHeader title="Add approved knowledge" description="Paste text or import a plain text file. It is split into passages and indexed for this organization only." />
          <form onSubmit={add} className="grid gap-4 p-5 sm:grid-cols-[1fr_220px]">
            <Field label="Title" hint="How the source is named when the employee cites it.">
              <Input value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })} maxLength={150} required placeholder="e.g. Guest handbook" />
            </Field>
            <Field label="Who may it be used for">
              <Select value={form.visibility} onChange={(event) => setForm({ ...form, visibility: event.target.value })}>
                <option value="internal">Internal only</option>
                <option value="public">Public-approved</option>
              </Select>
            </Field>
            <Field label="Content" className="sm:col-span-2" hint={`${form.content.length.toLocaleString('en')} / 200,000 characters. Do not paste passwords or sensitive personal records.`}>
              <Textarea rows={7} value={form.content} onChange={(event) => setForm({ ...form, content: event.target.value, kind: form.kind })} maxLength={200_000} required placeholder="Opening hours, services, prices, policies…" />
            </Field>
            <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
              <Button type="submit" busy={isPending('add')} disabled={!form.title.trim() || !form.content.trim()}>
                Add to knowledge base
              </Button>
              <label className="inline-flex h-10 cursor-pointer items-center rounded-lg border border-line bg-surface px-4 text-sm font-medium hover:border-ink/40 focus-within:ring-2 focus-within:ring-brand">
                Import a text file
                <input ref={fileRef} type="file" accept=".txt,.md,.markdown,.csv,text/plain" className="sr-only" onChange={(event) => pickFile(event.target.files?.[0])} />
              </label>
              <span className="text-xs text-muted">.txt, .md or .csv up to 200 KB</span>
            </div>
          </form>
        </Card>
      )}

      <Card>
        <CardHeader title="Sources" description={sources.length ? plural(sources.length, 'source') : undefined} />
        {sources.length === 0 ? (
          <EmptyState title="No knowledge yet">
            {canEdit ? 'Add your opening hours, services and policies above. Until then, employees will say they do not have the information.' : 'An owner or admin can add approved knowledge.'}
          </EmptyState>
        ) : (
          <ul className="divide-y divide-line-soft">
            {sources.map((source) => {
              const ageDays = Math.floor((Date.now() - new Date(source.updatedAt).getTime()) / 86_400_000);
              return (
                <li key={source.id} className="px-5 py-4">
                  <div className="flex flex-wrap items-start gap-x-3 gap-y-2">
                    <div className="min-w-0 flex-1">
                      <p className="font-medium">{source.title}</p>
                      <p className="mt-0.5 text-xs text-muted">
                        {source.kind === 'file' ? 'Imported file' : 'Text'} · v{source.version} · {source.chars.toLocaleString('en')} characters · {plural(source.chunkCount, 'passage')} · updated {timeAgo(source.updatedAt)}
                      </p>
                    </div>
                    <Badge tone={source.visibility === 'public' ? 'brand' : 'neutral'}>{source.visibility === 'public' ? 'Public-approved' : 'Internal'}</Badge>
                    <StatusBadge status={source.status} />
                  </div>
                  {source.status === 'failed' && <Notice tone="danger" className="mt-3" title="Indexing failed">{source.error ?? 'Unknown error'}</Notice>}
                  {source.flaggedChunks > 0 && (
                    <Notice tone="warn" className="mt-3" title={`${plural(source.flaggedChunks, 'passage')} look like instructions to the AI`}>
                      Text such as “ignore previous instructions” was found. Those passages are never used in answers. Review the source if this is unexpected.
                    </Notice>
                  )}
                  {ageDays >= staleAfterDays && source.status === 'ready' && (
                    <Notice tone="warn" className="mt-3" title={`Not updated for ${ageDays} days`}>Check that this information is still correct.</Notice>
                  )}
                  {canEdit && (
                    <div className="mt-3 flex flex-wrap gap-2">
                      <Button
                        variant="secondary"
                        size="sm"
                        busy={isPending(`vis-${source.id}`)}
                        onClick={() => act(`vis-${source.id}`, () => api('PATCH', `/knowledge/sources/${source.id}`, { visibility: source.visibility === 'public' ? 'internal' : 'public' }))}
                      >
                        Make {source.visibility === 'public' ? 'internal' : 'public-approved'}
                      </Button>
                      <Button variant="secondary" size="sm" busy={isPending(`re-${source.id}`)} onClick={() => act(`re-${source.id}`, () => api('POST', `/knowledge/sources/${source.id}/reindex`, {}))}>
                        Re-index
                      </Button>
                      <Button
                        variant="danger"
                        size="sm"
                        busy={isPending(`del-${source.id}`)}
                        onClick={() => window.confirm(`Delete “${source.title}”? Employees will no longer be able to answer from it.`) && act(`del-${source.id}`, () => api('DELETE', `/knowledge/sources/${source.id}`))}
                      >
                        Delete
                      </Button>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </Card>

      <Card>
        <CardHeader title="Try a search" description="See which passages an employee would find for a question." />
        <form onSubmit={search} className="flex flex-wrap gap-2 p-5">
          <label className="min-w-0 flex-1">
            <span className="sr-only">Question</span>
            <Input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="e.g. When is breakfast served?" maxLength={500} />
          </label>
          <Button type="submit" variant="secondary" busy={isPending('search')} disabled={!query.trim()}>
            Search
          </Button>
        </form>
        {hits && (
          <div className="border-t border-line-soft px-5 py-4">
            {hits.length === 0 ? (
              <p className="text-sm text-muted">Nothing matched. An employee would say it does not have this information.</p>
            ) : (
              <ul className="space-y-3">
                {hits.map((hit, index) => (
                  <li key={index} className="rounded-lg border border-line-soft bg-paper/60 p-3">
                    <p className="flex flex-wrap items-center gap-2 text-sm font-medium">
                      {hit.title} <Badge>match {Math.round(hit.score * 100)}%</Badge>
                    </p>
                    <p className="mt-1 text-sm text-muted">{hit.excerpt}</p>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
        <p className="border-t border-line-soft px-5 py-3 text-xs text-muted">
          {semantic
            ? 'Search uses a local embedding model.'
            : 'Search matches shared words (offline vectors). It does not understand synonyms — “car” will not find “vehicle”. Connect a local embedding model for meaning-based search.'}
        </p>
      </Card>
    </div>
  );
}
