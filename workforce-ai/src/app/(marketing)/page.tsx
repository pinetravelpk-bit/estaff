import Link from 'next/link';
import { Avatar, Badge, buttonClass } from '@/components/ui';
import { TEMPLATES } from '@/server/templates';

const steps = [
  { title: 'Pick a role', text: 'Start from one of 20 role templates — receptionist, sales, appointments, support and more — or a blank one.' },
  { title: 'Add approved knowledge', text: 'Paste or upload your own text. The employee answers business questions only from what you approved, and shows its source.' },
  { title: 'Decide what it may do', text: 'Every tool is off by default. Switch on lead capture, appointment requests or handover, and choose which ones need a person\'s approval.' },
  { title: 'Test, then activate', text: 'Try it in a sandbox that writes nothing. Activate when you are happy, pause any time, and roll back to an earlier version.' },
];

const principles = [
  { title: 'Approved knowledge only', text: 'If the answer is not in your approved sources, the employee says so and offers a person. It does not guess prices, hours or policies.' },
  { title: 'A person approves what matters', text: 'An appointment is a request until a team member confirms it. A drafted message is a draft until someone approves it.' },
  { title: 'Your data stays yours', text: 'Each organization\'s employees, knowledge, conversations and records are separated on the server, and checked on every request.' },
  { title: 'Says what it did — only after it did it', text: 'An action is reported as done only once the record has been written and read back. Failures are shown as failures.' },
];

const working = ['Organizations, team roles and invitations', 'Employee builder with versions and rollback', 'Knowledge base with cited answers', 'Sandbox and live chat inside the dashboard', 'Leads, appointment requests, approvals', 'Simple workflows and usage limits'];
const planned = ['Website chat widget', 'WhatsApp, voice and email channels', 'Calendar sync and live availability', 'PDF, spreadsheet and website import', 'Payments and invoicing', 'Platform administration'];

export default function HomePage() {
  return (
    <>
      <section className="relative overflow-hidden border-b border-line">
        <div className="mx-auto grid max-w-6xl gap-10 px-5 py-14 lg:grid-cols-[1.05fr_0.95fr] lg:items-center lg:py-20">
          <div>
            <p className="eyebrow mb-4">Workforce as a service</p>
            <h1 className="text-4xl font-semibold leading-[1.08] tracking-tight text-ink sm:text-5xl lg:text-[3.4rem]">
              Your business.
              <br />
              Your AI <span className="rounded-md bg-citrus px-2">workforce</span>.
            </h1>
            <p className="mt-5 max-w-xl text-lg text-muted">
              Build role-based AI employees that answer from your approved knowledge, capture leads and appointment requests, and hand over to your team — with a person approving anything sensitive.
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <Link href="/register" className={buttonClass('primary', 'lg')}>
                Create a workspace
              </Link>
              <Link href="/ai-employees" className={buttonClass('secondary', 'lg')}>
                See the 20 roles
              </Link>
            </div>
            <p className="mt-4 text-sm text-muted">Runs on your own server. No paid AI service is required to try it.</p>
          </div>

          <figure className="rounded-[20px] border border-line bg-surface p-4 shadow-[0_24px_60px_-30px_rgba(21,23,28,0.35)] sm:p-5">
            <div className="flex items-center gap-3 border-b border-line-soft pb-3">
              <Avatar name="AI Receptionist" department="Operations" />
              <div>
                <p className="text-sm font-semibold">AI Receptionist</p>
                <p className="text-xs text-muted">Answers from approved knowledge</p>
              </div>
              <span className="ml-auto"><Badge tone="ok" dot>Active</Badge></span>
            </div>
            <div className="space-y-3 py-4 text-sm">
              <p className="ml-auto w-fit max-w-[85%] rounded-2xl rounded-br-md bg-ink px-3.5 py-2 text-white">When is breakfast served? I&apos;m Sara, 0300 1234567.</p>
              <div className="w-fit max-w-[92%] rounded-2xl rounded-bl-md bg-paper px-3.5 py-2.5">
                <p>According to &quot;Guest handbook&quot;: Breakfast is served from 7am to 10am in the garden café.</p>
                <p className="mt-2">I have saved your details so the team can follow up.</p>
                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  <Badge tone="brand">Source: Guest handbook</Badge>
                  <Badge tone="ok">Lead saved</Badge>
                </div>
              </div>
            </div>
            <figcaption className="border-t border-line-soft pt-3 text-xs text-muted">Example conversation, shown for illustration.</figcaption>
          </figure>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-5 py-14" aria-labelledby="how">
        <p className="eyebrow mb-2">How it works</p>
        <h2 id="how" className="max-w-2xl text-3xl font-semibold tracking-tight">From a role template to a working employee in four steps</h2>
        <ol className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {steps.map((step, index) => (
            <li key={step.title} className="rounded-[14px] border border-line bg-surface p-5">
              <span className="font-mono text-sm text-brand">0{index + 1}</span>
              <h3 className="mt-2 text-lg font-semibold tracking-tight">{step.title}</h3>
              <p className="mt-1.5 text-sm text-muted">{step.text}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="border-y border-line bg-surface" aria-labelledby="roles">
        <div className="mx-auto max-w-6xl px-5 py-14">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="eyebrow mb-2">Role templates</p>
              <h2 id="roles" className="text-3xl font-semibold tracking-tight">One engine, twenty starting roles</h2>
              <p className="mt-2 max-w-2xl text-muted">A template is a job description with instructions and limits — not a separately trained AI. You configure each one for your business.</p>
            </div>
            <Link href="/ai-employees" className={buttonClass('secondary')}>All roles</Link>
          </div>
          <ul className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {TEMPLATES.slice(0, 8).map((template) => (
              <li key={template.id}>
                <Link href={`/ai-employees/${template.id}`} className="flex h-full gap-3 rounded-[14px] border border-line bg-paper/60 p-4 transition-colors hover:border-ink/40">
                  <Avatar name={template.name} department={template.department} />
                  <span>
                    <span className="block font-semibold tracking-tight">{template.name}</span>
                    <span className="mt-0.5 block text-sm text-muted">{template.department}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-5 py-14" aria-labelledby="principles">
        <p className="eyebrow mb-2">Built-in limits</p>
        <h2 id="principles" className="max-w-2xl text-3xl font-semibold tracking-tight">Helpful, and careful about what it claims</h2>
        <div className="mt-8 grid gap-4 sm:grid-cols-2">
          {principles.map((item) => (
            <div key={item.title} className="rounded-[14px] border border-line bg-surface p-5">
              <h3 className="text-lg font-semibold tracking-tight">{item.title}</h3>
              <p className="mt-1.5 text-sm text-muted">{item.text}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="border-t border-line bg-ink text-white" aria-labelledby="status">
        <div className="mx-auto grid max-w-6xl gap-8 px-5 py-14 lg:grid-cols-[1fr_1fr_1fr]">
          <div>
            <p className="font-mono text-[0.7rem] uppercase tracking-[0.12em] text-white/60">Where the product is today</p>
            <h2 id="status" className="mt-2 text-3xl font-semibold tracking-tight">An honest status</h2>
            <p className="mt-3 text-white/70">This is an early build. We list what works and what does not, so you can judge it on what it does.</p>
            <Link href="/register" className={`${buttonClass('secondary', 'lg')} mt-6`}>Try it yourself</Link>
          </div>
          <div>
            <h3 className="font-semibold text-citrus">Working now</h3>
            <ul className="mt-3 space-y-2 text-sm text-white/85">
              {working.map((item) => <li key={item} className="flex gap-2"><span aria-hidden="true" className="text-citrus">✓</span>{item}</li>)}
            </ul>
          </div>
          <div>
            <h3 className="font-semibold text-white/70">Not built yet</h3>
            <ul className="mt-3 space-y-2 text-sm text-white/60">
              {planned.map((item) => <li key={item} className="flex gap-2"><span aria-hidden="true">○</span>{item}</li>)}
            </ul>
          </div>
        </div>
      </section>
    </>
  );
}
