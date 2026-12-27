import type { Metadata } from 'next';
import Link from 'next/link';
import { Avatar } from '@/components/ui';
import { TEMPLATES } from '@/server/templates';

export const metadata: Metadata = {
  title: 'AI employee role templates',
  description: 'Twenty role templates — receptionist, sales, appointments, support, HR and more — each a starting configuration you adapt to your business.',
};

export default function EmployeesPage() {
  const departments = [...new Set(TEMPLATES.map((template) => template.department))];
  return (
    <div className="mx-auto max-w-6xl px-5 py-12">
      <p className="eyebrow mb-2">Role templates</p>
      <h1 className="max-w-3xl text-4xl font-semibold tracking-tight">Twenty roles to start from</h1>
      <p className="mt-3 max-w-2xl text-lg text-muted">
        Each template is a job description with instructions and limits for the same underlying engine. None of them can do anything outside the chat until you switch a tool on.
      </p>
      {departments.map((department) => (
        <section key={department} className="mt-10" aria-labelledby={`dept-${department}`}>
          <h2 id={`dept-${department}`} className="text-xl font-semibold tracking-tight">{department}</h2>
          <ul className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {TEMPLATES.filter((template) => template.department === department).map((template) => (
              <li key={template.id}>
                <Link href={`/ai-employees/${template.id}`} className="flex h-full gap-3.5 rounded-[14px] border border-line bg-surface p-5 transition-colors hover:border-ink/40">
                  <Avatar name={template.name} department={template.department} />
                  <span>
                    <span className="block font-semibold tracking-tight">{template.name}</span>
                    <span className="mt-1 block text-sm text-muted">{template.description}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
