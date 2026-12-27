import type { ComponentProps, ReactNode } from 'react';

const cx = (...parts: Array<string | false | null | undefined>) => parts.filter(Boolean).join(' ');
export { cx };

// ── Buttons ─────────────────────────────────────────────────────────────────

const buttonBase =
  'inline-flex items-center justify-center gap-2 rounded-lg font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-55 whitespace-nowrap';
const buttonVariants = {
  primary: 'bg-brand text-white hover:bg-brand-dark',
  secondary: 'bg-surface text-ink border border-line hover:border-ink/40',
  ghost: 'text-ink-soft hover:bg-ink/5',
  danger: 'bg-surface text-danger border border-danger/30 hover:bg-danger-soft',
  dark: 'bg-ink text-white hover:bg-ink-soft',
} as const;
const buttonSizes = { sm: 'h-8 px-3 text-sm', md: 'h-10 px-4 text-sm', lg: 'h-12 px-6 text-base' } as const;

export type ButtonProps = ComponentProps<'button'> & { variant?: keyof typeof buttonVariants; size?: keyof typeof buttonSizes; busy?: boolean };

export function buttonClass(variant: keyof typeof buttonVariants = 'primary', size: keyof typeof buttonSizes = 'md', className?: string) {
  return cx(buttonBase, buttonVariants[variant], buttonSizes[size], className);
}

export function Button({ variant = 'primary', size = 'md', busy, className, children, disabled, type = 'button', ...rest }: ButtonProps) {
  return (
    <button type={type} className={buttonClass(variant, size, className)} disabled={disabled || busy} aria-busy={busy || undefined} {...rest}>
      {busy && <Spinner />}
      {children}
    </button>
  );
}

export function Spinner({ className }: { className?: string }) {
  return (
    <svg className={cx('h-4 w-4 animate-spin', className)} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeOpacity="0.25" strokeWidth="3" />
      <path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

// ── Form controls ───────────────────────────────────────────────────────────

const control =
  'w-full rounded-lg border border-line bg-surface px-3 text-[15px] text-ink placeholder:text-faint focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20 disabled:bg-paper disabled:text-muted';

export function Input({ className, ...rest }: ComponentProps<'input'>) {
  return <input className={cx(control, 'h-10', className)} {...rest} />;
}

export function Textarea({ className, ...rest }: ComponentProps<'textarea'>) {
  return <textarea className={cx(control, 'py-2 leading-relaxed', className)} {...rest} />;
}

export function Select({ className, children, ...rest }: ComponentProps<'select'>) {
  return (
    <select className={cx(control, 'h-10 pr-8', className)} {...rest}>
      {children}
    </select>
  );
}

/** A labelled control. The label wraps the control, so it is always associated for screen readers. */
export function Field({ label, hint, children, className }: { label: string; hint?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <label className={cx('block', className)}>
      <span className="mb-1.5 block text-sm font-medium text-ink">{label}</span>
      {children}
      {hint && <span className="mt-1.5 block text-xs leading-relaxed text-muted">{hint}</span>}
    </label>
  );
}

export function Toggle({ checked, onChange, label, description, disabled }: { checked: boolean; onChange: (value: boolean) => void; label: string; description?: ReactNode; disabled?: boolean }) {
  return (
    <label className={cx('flex items-start gap-3', disabled ? 'opacity-60' : 'cursor-pointer')}>
      <span className="relative mt-0.5 inline-flex shrink-0">
        <input type="checkbox" role="switch" className="peer sr-only" checked={checked} disabled={disabled} onChange={(event) => onChange(event.target.checked)} />
        <span className="h-6 w-11 rounded-full bg-ink/20 transition-colors peer-checked:bg-brand peer-focus-visible:ring-2 peer-focus-visible:ring-brand peer-focus-visible:ring-offset-2" />
        <span className="absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform peer-checked:translate-x-5" />
      </span>
      <span>
        <span className="block text-sm font-medium text-ink">{label}</span>
        {description && <span className="mt-0.5 block text-sm text-muted">{description}</span>}
      </span>
    </label>
  );
}

// ── Surfaces ────────────────────────────────────────────────────────────────

export function Card({ className, children, ...rest }: ComponentProps<'div'>) {
  return (
    <div className={cx('min-w-0 rounded-[14px] border border-line bg-surface', className)} {...rest}>
      {children}
    </div>
  );
}

export function CardHeader({ title, description, action }: { title: ReactNode; description?: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-3 border-b border-line-soft px-5 py-4">
      <div className="min-w-0">
        <h2 className="text-base font-semibold tracking-tight text-ink">{title}</h2>
        {description && <p className="mt-0.5 text-sm text-muted">{description}</p>}
      </div>
      {action}
    </div>
  );
}

export function PageHeader({ eyebrow, title, description, action }: { eyebrow?: string; title: ReactNode; description?: ReactNode; action?: ReactNode }) {
  return (
    <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0 max-w-2xl">
        {eyebrow && <p className="eyebrow mb-1.5">{eyebrow}</p>}
        <h1 className="text-2xl font-semibold tracking-tight text-ink sm:text-[1.75rem]">{title}</h1>
        {description && <p className="mt-1.5 text-[15px] text-muted">{description}</p>}
      </div>
      {action && <div className="flex flex-wrap items-center gap-2">{action}</div>}
    </header>
  );
}

const tones = {
  neutral: 'bg-ink/[0.06] text-ink-soft',
  brand: 'bg-brand-soft text-brand-dark',
  ok: 'bg-ok-soft text-ok',
  warn: 'bg-warn-soft text-warn',
  danger: 'bg-danger-soft text-danger',
} as const;
export type Tone = keyof typeof tones;

export function Badge({ tone = 'neutral', children, dot }: { tone?: Tone; children: ReactNode; dot?: boolean }) {
  return (
    <span className={cx('inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium', tones[tone])}>
      {dot && <span className="h-1.5 w-1.5 rounded-full bg-current" aria-hidden="true" />}
      {children}
    </span>
  );
}

const STATUS_TONES: Record<string, Tone> = {
  active: 'ok', ready: 'ok', completed: 'ok', confirmed: 'ok', won: 'ok', open: 'ok', executed: 'ok', enabled: 'ok',
  draft: 'neutral', closed: 'neutral', cancelled: 'neutral', lost: 'neutral', archived: 'neutral', simulated: 'neutral', disabled: 'neutral', new: 'brand',
  qualified: 'brand', contacted: 'brand', processing: 'brand', pending: 'brand', executing: 'brand', requested: 'warn',
  paused: 'warn', awaiting_approval: 'warn', human: 'warn',
  failed: 'danger', rejected: 'danger',
};
const STATUS_LABELS: Record<string, string> = { human: 'With a person', awaiting_approval: 'Awaiting approval', open: 'AI answering' };

export function StatusBadge({ status }: { status: string }) {
  return (
    <Badge tone={STATUS_TONES[status] ?? 'neutral'} dot>
      {STATUS_LABELS[status] ?? status.replace(/_/g, ' ').replace(/^\w/, (c) => c.toUpperCase())}
    </Badge>
  );
}

const noticeTones = {
  info: 'border-brand/20 bg-brand-soft text-brand-dark',
  warn: 'border-warn/25 bg-warn-soft text-warn',
  danger: 'border-danger/25 bg-danger-soft text-danger',
  ok: 'border-ok/25 bg-ok-soft text-ok',
} as const;

export function Notice({ tone = 'info', title, children, className }: { tone?: keyof typeof noticeTones; title?: ReactNode; children?: ReactNode; className?: string }) {
  return (
    <div role={tone === 'danger' ? 'alert' : 'status'} className={cx('rounded-lg border px-4 py-3 text-sm', noticeTones[tone], className)}>
      {title && <p className="font-semibold">{title}</p>}
      {children && <div className={cx(title ? 'mt-0.5' : '', 'text-ink-soft')}>{children}</div>}
    </div>
  );
}

export function EmptyState({ title, children, action }: { title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center px-6 py-12 text-center">
      <div className="mb-4 grid h-12 w-12 place-items-center rounded-xl border border-dashed border-ink/25 text-faint" aria-hidden="true">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><path d="M12 5v14M5 12h14" /></svg>
      </div>
      <h3 className="text-base font-semibold text-ink">{title}</h3>
      {children && <p className="mt-1 max-w-md text-sm text-muted">{children}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

/** Initials tile for an AI employee. The colour comes from the department, so teams are recognisable. */
const DEPARTMENT_COLORS: Record<string, string> = {
  Operations: 'bg-[#e9ecff] text-[#1a2aa8]',
  Sales: 'bg-[#e2f4ea] text-[#14784a]',
  Support: 'bg-[#fbefd8] text-[#a35c08]',
  HR: 'bg-[#f3e6fb] text-[#7a2ba8]',
  Marketing: 'bg-[#fde6ee] text-[#b4235a]',
  Hospitality: 'bg-[#dff3f6] text-[#0e6c7a]',
  IT: 'bg-[#e6e8ee] text-[#2a2e37]',
  Finance: 'bg-[#eef3d0] text-[#566312]',
};

export function Avatar({ name, department, size = 'md' }: { name: string; department?: string; size?: 'sm' | 'md' | 'lg' }) {
  const initials = name
    .replace(/^AI\s+/i, '')
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word[0]?.toUpperCase() ?? '')
    .join('');
  const sizes = { sm: 'h-8 w-8 text-xs rounded-lg', md: 'h-10 w-10 text-sm rounded-xl', lg: 'h-14 w-14 text-lg rounded-2xl' };
  return (
    <span aria-hidden="true" className={cx('grid shrink-0 place-items-center font-semibold', sizes[size], DEPARTMENT_COLORS[department ?? ''] ?? 'bg-ink/[0.07] text-ink-soft')}>
      {initials || 'AI'}
    </span>
  );
}

export function Table({ children }: { children: ReactNode }) {
  return (
    // "relative" keeps visually-hidden labels inside cells clipped by this scroller; without it they
    // are positioned against the page and make the whole page scroll sideways on a phone.
    <div className="relative overflow-x-auto">
      <table className="w-full min-w-[640px] text-left text-sm [&_td]:px-5 [&_td]:py-3 [&_th]:px-5 [&_th]:py-2.5 [&_th]:text-xs [&_th]:font-medium [&_th]:uppercase [&_th]:tracking-wide [&_th]:text-muted [&_tbody_tr]:border-t [&_tbody_tr]:border-line-soft">
        {children}
      </table>
    </div>
  );
}
