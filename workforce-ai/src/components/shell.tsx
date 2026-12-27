'use client';

import {
  Bot,
  CalendarClock,
  ClipboardCheck,
  Gauge,
  LayoutDashboard,
  LibraryBig,
  LogOut,
  Menu,
  MessagesSquare,
  Settings,
  Store,
  UserRoundSearch,
  Users,
  Workflow,
  X,
} from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState, type ReactNode } from 'react';
import { api } from '@/lib/api-client';
import { Logo } from './brand';
import { cx } from './ui';

export type NavKey = 'overview' | 'employees' | 'marketplace' | 'knowledge' | 'conversations' | 'tasks' | 'leads' | 'appointments' | 'workflows' | 'usage' | 'team' | 'settings';

const NAV: Array<{ key: NavKey; href: string; label: string; icon: typeof Bot; group: string }> = [
  { key: 'overview', href: '/app', label: 'Overview', icon: LayoutDashboard, group: 'Workspace' },
  { key: 'employees', href: '/app/employees', label: 'AI employees', icon: Bot, group: 'Workspace' },
  { key: 'marketplace', href: '/app/marketplace', label: 'Marketplace', icon: Store, group: 'Workspace' },
  { key: 'knowledge', href: '/app/knowledge', label: 'Knowledge', icon: LibraryBig, group: 'Workspace' },
  { key: 'conversations', href: '/app/conversations', label: 'Conversations', icon: MessagesSquare, group: 'Work' },
  { key: 'tasks', href: '/app/tasks', label: 'Approvals', icon: ClipboardCheck, group: 'Work' },
  { key: 'leads', href: '/app/leads', label: 'Leads', icon: UserRoundSearch, group: 'Work' },
  { key: 'appointments', href: '/app/appointments', label: 'Appointments', icon: CalendarClock, group: 'Work' },
  { key: 'workflows', href: '/app/workflows', label: 'Workflows', icon: Workflow, group: 'Work' },
  { key: 'usage', href: '/app/usage', label: 'Usage & plan', icon: Gauge, group: 'Organization' },
  { key: 'team', href: '/app/team', label: 'Team', icon: Users, group: 'Organization' },
  { key: 'settings', href: '/app/settings', label: 'Settings', icon: Settings, group: 'Organization' },
];

type Props = {
  children: ReactNode;
  allowed: NavKey[];
  badges: Partial<Record<NavKey, number>>;
  user: { name: string; email: string; roleLabel: string };
  organization: { id: string; name: string };
  organizations: Array<{ id: string; name: string }>;
  aiMode: 'offline' | 'ollama';
};

export function Shell({ children, allowed, badges, user, organization, organizations, aiMode }: Props) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => event.key === 'Escape' && setOpen(false);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  const items = NAV.filter((item) => allowed.includes(item.key));
  const groups = [...new Set(items.map((item) => item.group))];
  const isActive = (href: string) => (href === '/app' ? pathname === '/app' : pathname === href || pathname.startsWith(`${href}/`));

  async function switchOrg(orgId: string) {
    if (orgId === organization.id) return;
    await api('POST', '/organizations/switch', { orgId });
    window.location.assign('/app');
  }

  async function signOut() {
    await api('POST', '/auth/logout', {}).catch(() => {});
    window.location.assign('/login');
  }

  const sidebar = (
    <div className="flex h-full flex-col bg-ink text-white">
      <div className="flex h-16 items-center justify-between px-5">
        <Logo href="/app" inverted />
        <button type="button" className="rounded-lg p-2 text-white/70 hover:bg-white/10 lg:hidden" onClick={() => setOpen(false)} aria-label="Close menu">
          <X size={20} />
        </button>
      </div>
      <div className="px-3 pb-2">
        {organizations.length > 1 ? (
          <label className="block">
            <span className="sr-only">Organization</span>
            <select
              value={organization.id}
              onChange={(event) => switchOrg(event.target.value)}
              className="h-10 w-full rounded-lg border border-white/15 bg-white/5 px-3 text-sm font-medium text-white focus:border-citrus focus:outline-none"
            >
              {organizations.map((org) => (
                <option key={org.id} value={org.id} className="text-ink">
                  {org.name}
                </option>
              ))}
            </select>
          </label>
        ) : (
          <p className="truncate rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-sm font-medium" title={organization.name}>
            {organization.name}
          </p>
        )}
      </div>
      <nav aria-label="Dashboard" className="flex-1 overflow-y-auto px-3 py-2">
        {groups.map((group) => (
          <div key={group} className="mb-4">
            <p className="px-2 pb-1.5 font-mono text-[0.65rem] uppercase tracking-[0.14em] text-white/40">{group}</p>
            <ul className="space-y-0.5">
              {items
                .filter((item) => item.group === group)
                .map((item) => {
                  const active = isActive(item.href);
                  const Icon = item.icon;
                  const badge = badges[item.key];
                  return (
                    <li key={item.key}>
                      <Link
                        href={item.href}
                        aria-current={active ? 'page' : undefined}
                        className={cx(
                          'relative flex h-10 items-center gap-3 rounded-lg px-2.5 text-sm font-medium transition-colors',
                          active ? 'bg-white/10 text-white' : 'text-white/70 hover:bg-white/5 hover:text-white',
                        )}
                      >
                        {active && <span className="absolute -left-3 h-5 w-1 rounded-r bg-citrus" aria-hidden="true" />}
                        <Icon size={18} strokeWidth={1.8} aria-hidden="true" />
                        <span className="flex-1 truncate">{item.label}</span>
                        {badge ? (
                          <span className="rounded-full bg-citrus px-1.5 text-[11px] font-semibold leading-5 text-ink" aria-label={`${badge} waiting`}>
                            {badge}
                          </span>
                        ) : null}
                      </Link>
                    </li>
                  );
                })}
            </ul>
          </div>
        ))}
      </nav>
      <div className="border-t border-white/10 p-3">
        <p className="mb-2 rounded-lg bg-white/5 px-2.5 py-2 text-xs leading-relaxed text-white/60">
          {aiMode === 'offline' ? (
            <>
              <strong className="text-white/85">Offline mode.</strong> Answers quote your approved knowledge. No generative model is connected.
            </>
          ) : (
            <>
              <strong className="text-white/85">Local model.</strong> Answers are generated by your Ollama server.
            </>
          )}
        </p>
        <div className="flex items-center gap-2.5 px-1">
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium">{user.name}</p>
            <p className="truncate text-xs text-white/50">{user.roleLabel}</p>
          </div>
          <button type="button" onClick={signOut} className="rounded-lg p-2 text-white/70 hover:bg-white/10 hover:text-white" aria-label="Sign out" title="Sign out">
            <LogOut size={18} />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-dvh lg:pl-64">
      <a href="#content" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[60] focus:rounded-lg focus:bg-ink focus:px-4 focus:py-2 focus:text-white">
        Skip to content
      </a>
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-64 lg:block">{sidebar}</aside>

      <div className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-line bg-paper/95 px-4 backdrop-blur lg:hidden">
        <Logo href="/app" />
        <button type="button" onClick={() => setOpen(true)} className="rounded-lg p-2 text-ink hover:bg-ink/5" aria-label="Open menu" aria-expanded={open}>
          <Menu size={22} />
        </button>
      </div>
      {open && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Menu">
          <button type="button" className="absolute inset-0 bg-ink/50" aria-label="Close menu" onClick={() => setOpen(false)} />
          <div className="absolute inset-y-0 left-0 w-[84%] max-w-xs shadow-2xl">{sidebar}</div>
        </div>
      )}

      <main id="content" className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
        {children}
      </main>
    </div>
  );
}
