'use client';

import { Button, Notice } from '@/components/ui';

export default function AppError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="mx-auto max-w-xl py-16">
      <Notice tone="danger" title="This page could not be loaded">
        <p>Something went wrong on our side. Your data has not been changed.</p>
        {error.digest && <p className="mt-1 font-mono text-xs">Reference: {error.digest}</p>}
        <Button variant="secondary" size="sm" className="mt-3" onClick={reset}>
          Try again
        </Button>
      </Notice>
    </div>
  );
}
