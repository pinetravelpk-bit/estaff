import Link from 'next/link';
import { Logo } from '@/components/brand';
import { buttonClass } from '@/components/ui';

export default function NotFound() {
  return (
    <main className="grid min-h-dvh place-items-center px-6">
      <div className="max-w-md text-center">
        <div className="mb-8 flex justify-center">
          <Logo />
        </div>
        <p className="eyebrow">404</p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight">This page does not exist</h1>
        <p className="mt-3 text-muted">It may have been removed, or it belongs to an organization you are not signed in to.</p>
        <div className="mt-6 flex justify-center gap-3">
          <Link href="/app" className={buttonClass('primary')}>
            Go to dashboard
          </Link>
          <Link href="/" className={buttonClass('secondary')}>
            Home
          </Link>
        </div>
      </div>
    </main>
  );
}
