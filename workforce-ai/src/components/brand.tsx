import Link from 'next/link';
import { cx } from './ui';

export function Logo({ href = '/', inverted = false, className }: { href?: string; inverted?: boolean; className?: string }) {
  return (
    <Link href={href} className={cx('inline-flex items-center gap-2.5 font-semibold tracking-tight', inverted ? 'text-white' : 'text-ink', className)} aria-label="Workforce AI home">
      <svg width="28" height="28" viewBox="0 0 32 32" aria-hidden="true">
        <rect width="32" height="32" rx="8" fill={inverted ? '#ffffff' : '#15171c'} />
        <path d="M7 10l4 12 5-9 5 9 4-12" fill="none" stroke={inverted ? '#15171c' : '#ffffff'} strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
        <circle cx="25" cy="8" r="3" fill="#d8f04a" />
      </svg>
      <span className="text-[17px]">Workforce AI</span>
    </Link>
  );
}
