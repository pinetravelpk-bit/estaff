import Link from 'next/link';
import { buttonClass, Card, EmptyState } from '@/components/ui';
import { requireSession } from '@/lib/page-session';
import { ROLE_LABELS } from '@/server/auth/rbac';

export default async function NoAccessPage() {
  const session = await requireSession();
  return (
    <Card>
      <EmptyState title="Your role does not include this page" action={<Link href="/app" className={buttonClass('secondary')}>Back to overview</Link>}>
        You are signed in as {ROLE_LABELS[session.role]}. Ask an owner or admin of {session.orgName} if you need access.
      </EmptyState>
    </Card>
  );
}
