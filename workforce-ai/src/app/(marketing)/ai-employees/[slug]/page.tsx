import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Avatar, Badge, buttonClass } from '@/components/ui';
import { templateById, TEMPLATES } from '@/server/templates';
import { TOOLS } from '@/server/tools/registry';

export const dynamicParams = false;
export const generateStaticParams = () => TEMPLATES.map((template) => ({ slug: template.id }));

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const template = templateById((await params).slug);
  return template ? { title: template.name, description: template.description } : {};
}

export default async function TemplatePage({ params }: { params: Promise<{ slug: string }> }) {
  const template = templateById((await params).slug);
  if (!template) notFound();
  return (
    <div className="mx-auto max-w-4xl px-5 py-12">
      <nav aria-label="Breadcrumb" className="mb-6 text-sm text-muted">
        <Link href="/ai-employees" className="hover:text-brand">AI employees</Link> <span aria-hidden="true">/</span> {template.name}
      </nav>
      <div className="flex flex-wrap items-start gap-5">
        <Avatar name={template.name} department={template.department} size="lg" />
        <div className="min-w-0 flex-1">
          <Badge>{template.department}</Badge>
          <h1 className="mt-2 text-4xl font-semibold tracking-tight">{template.name}</h1>
          <p className="mt-3 text-lg text-muted">{template.description}</p>
        </div>
      </div>

      <div className="mt-10 grid gap-4 sm:grid-cols-2">
        <section className="rounded-[14px] border border-line bg-surface p-6">
          <h2 className="text-lg font-semibold tracking-tight">What it does</h2>
          <ul className="mt-3 space-y-2.5 text-[15px] text-ink-soft">
            {template.duties.map((duty) => <li key={duty} className="flex gap-2.5"><span aria-hidden="true" className="text-ok">✓</span>{duty}</li>)}
          </ul>
        </section>
        <section className="rounded-[14px] border border-line bg-surface p-6">
          <h2 className="text-lg font-semibold tracking-tight">What it never does</h2>
          <ul className="mt-3 space-y-2.5 text-[15px] text-ink-soft">
            {template.boundaries.map((boundary) => <li key={boundary} className="flex gap-2.5"><span aria-hidden="true" className="text-danger">✕</span>{boundary.replace(/^Never /, '')}</li>)}
          </ul>
        </section>
      </div>

      <section className="mt-4 rounded-[14px] border border-line bg-surface p-6">
        <h2 className="text-lg font-semibold tracking-tight">Tools that suit this role</h2>
        <p className="mt-1 text-sm text-muted">All tools are off until you enable them, and each can require a person&apos;s approval.</p>
        <ul className="mt-4 grid gap-3 sm:grid-cols-3">
          {template.suggestedTools.map((id) => (
            <li key={id} className="rounded-xl border border-line-soft bg-paper/60 p-4">
              <p className="font-medium">{TOOLS[id].title}</p>
              <p className="mt-1 text-sm text-muted">{TOOLS[id].description}</p>
            </li>
          ))}
        </ul>
      </section>

      <div className="mt-8 flex flex-wrap items-center gap-3">
        <Link href="/register" className={buttonClass('primary', 'lg')}>Create a workspace and configure this role</Link>
        <Link href="/ai-employees" className={buttonClass('ghost', 'lg')}>Back to all roles</Link>
      </div>
    </div>
  );
}
