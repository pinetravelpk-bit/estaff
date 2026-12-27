import type { Metadata } from 'next';
import Link from 'next/link';
import { buttonClass, Notice } from '@/components/ui';
import { PLANS } from '@/server/plans';

export const metadata: Metadata = { title: 'Pricing', description: 'Proposed plans for Workforce AI. Billing is not live: plans in the app are a no-charge simulation.' };

export default function PricingPage() {
  return (
    <div className="mx-auto max-w-6xl px-5 py-12">
      <p className="eyebrow mb-2">Pricing</p>
      <h1 className="max-w-3xl text-4xl font-semibold tracking-tight">Proposed plans</h1>
      <p className="mt-3 max-w-2xl text-lg text-muted">These are the plans we intend to offer. Prices may change once real running costs are measured.</p>
      <Notice tone="info" title="Nothing is charged today" className="mt-6 max-w-3xl">
        No payment system is connected. Inside the app you can switch plans freely to see how the limits behave — it is a simulation and no money is collected.
      </Notice>
      <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {Object.entries(PLANS).map(([id, plan]) => (
          <li key={id} className={`flex flex-col rounded-[14px] border bg-surface p-6 ${id === 'professional' ? 'border-brand ring-2 ring-brand/15' : 'border-line'}`}>
            <h2 className="text-lg font-semibold tracking-tight">{plan.name}</h2>
            <p className="mt-3">
              <span className="text-4xl font-semibold tracking-tight">${plan.priceUsd.toLocaleString('en')}</span>
              <span className="text-muted">{id === 'enterprise' ? '+ / month' : ' / month'}</span>
            </p>
            <ul className="mt-5 flex-1 space-y-2 text-sm text-ink-soft">
              <li>{plan.employees === 1 ? '1 AI employee' : `Up to ${plan.employees} AI employees`}</li>
              <li>{plan.monthlyRequests.toLocaleString('en')} AI requests a month</li>
              <li>Knowledge base, leads, appointments, approvals</li>
            </ul>
            <Link href="/register" className={`${buttonClass(id === 'professional' ? 'primary' : 'secondary')} mt-6`}>Start with {plan.name}</Link>
          </li>
        ))}
      </ul>
      <section className="mt-12 max-w-3xl">
        <h2 className="text-xl font-semibold tracking-tight">What running it actually costs</h2>
        <p className="mt-2 text-muted">
          The software and the built-in offline mode are free to run. Real costs come from the server it runs on, a GPU if you use a larger local model, and — once those channels exist — telephony minutes, WhatsApp conversations and payment processing fees. None of these are switched on without your decision.
        </p>
      </section>
    </div>
  );
}
