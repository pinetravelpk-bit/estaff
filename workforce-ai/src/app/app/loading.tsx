import { Spinner } from '@/components/ui';

export default function Loading() {
  return (
    <div className="grid place-items-center py-24 text-muted" role="status" aria-live="polite">
      <Spinner className="size-5" />
      <span className="sr-only">Loading…</span>
    </div>
  );
}
