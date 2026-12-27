import type { ReactNode } from 'react';
import { Logo } from '@/components/brand';

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-[1fr_1.1fr]">
      <aside className="hidden flex-col justify-between bg-ink p-10 text-white lg:flex">
        <Logo inverted />
        <div>
          <p className="max-w-md text-3xl font-semibold leading-tight tracking-tight">
            AI employees that answer from what you approved — and ask before they act.
          </p>
          <ul className="mt-6 space-y-2 text-sm text-white/70">
            <li>• Every tool is off until you switch it on</li>
            <li>• A sandbox that never writes records</li>
            <li>• Runs on your own server, with no paid AI service required</li>
          </ul>
        </div>
        <p className="text-xs text-white/50">An eClick.pk product · early build</p>
      </aside>
      <main className="flex flex-col justify-center px-5 py-10 sm:px-10">
        <div className="mx-auto w-full max-w-md">
          <div className="mb-8 lg:hidden">
            <Logo />
          </div>
          {children}
        </div>
      </main>
    </div>
  );
}
