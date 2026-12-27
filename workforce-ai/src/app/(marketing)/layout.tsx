import Link from 'next/link';
import type { ReactNode } from 'react';
import { Logo } from '@/components/brand';
import { buttonClass } from '@/components/ui';

const links = [
  { href: '/ai-employees', label: 'AI employees' },
  { href: '/pricing', label: 'Pricing' },
];

export default function MarketingLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-ink focus:px-4 focus:py-2 focus:text-white">
        Skip to content
      </a>
      <header className="sticky top-0 z-40 border-b border-line bg-paper/90 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-5">
          <Logo />
          <nav aria-label="Main" className="flex items-center gap-1 sm:gap-2">
            {links.map((link) => (
              <Link key={link.href} href={link.href} className="hidden rounded-lg px-3 py-2 text-sm font-medium text-ink-soft hover:bg-ink/5 sm:block">
                {link.label}
              </Link>
            ))}
            <Link href="/login" className="rounded-lg px-3 py-2 text-sm font-medium text-ink-soft hover:bg-ink/5">
              Sign in
            </Link>
            <Link href="/register" className={buttonClass('dark', 'md')}>
              Create workspace
            </Link>
          </nav>
        </div>
      </header>
      <main id="main" className="flex-1">
        {children}
      </main>
      <footer className="border-t border-line bg-surface">
        <div className="mx-auto grid max-w-6xl gap-8 px-5 py-10 sm:grid-cols-[1.4fr_1fr_1fr]">
          <div>
            <Logo />
            <p className="mt-3 max-w-sm text-sm text-muted">
              Role-based AI employees that answer from your approved knowledge and ask a person before anything sensitive happens. An eClick.pk product.
            </p>
          </div>
          <nav aria-label="Product" className="text-sm">
            <p className="eyebrow mb-3">Product</p>
            <ul className="space-y-2">
              <li><Link className="text-ink-soft hover:text-brand" href="/ai-employees">AI employees</Link></li>
              <li><Link className="text-ink-soft hover:text-brand" href="/pricing">Pricing</Link></li>
              <li><Link className="text-ink-soft hover:text-brand" href="/register">Create workspace</Link></li>
            </ul>
          </nav>
          <div className="text-sm">
            <p className="eyebrow mb-3">Status</p>
            <p className="text-muted">Early build. Chats run inside the dashboard; website widget, WhatsApp, voice, email and payments are not connected yet.</p>
          </div>
        </div>
      </footer>
    </div>
  );
}
