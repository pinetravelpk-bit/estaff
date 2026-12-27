'use client';

import { useCallback, useState } from 'react';

/** Tracks the pending and error state of one user action. */
export function useAction() {
  const [pending, setPending] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const run = useCallback(async <T,>(key: string, action: () => Promise<T>): Promise<T | undefined> => {
    setPending(key);
    setError(null);
    try {
      return await action();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Something went wrong. Please try again.');
      return undefined;
    } finally {
      setPending(null);
    }
  }, []);

  return { pending, error, setError, run, isPending: (key: string) => pending === key };
}
