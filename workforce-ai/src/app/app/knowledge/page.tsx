import { KnowledgeManager } from '@/components/knowledge-manager';
import { PageHeader } from '@/components/ui';
import { requireSession } from '@/lib/page-session';
import { can } from '@/server/auth/rbac';
import { listSources, STALE_AFTER_DAYS } from '@/server/knowledge';
import { getEmbeddingProvider } from '@/server/knowledge/embeddings';

export const metadata = { title: 'Knowledge' };

export default async function KnowledgePage() {
  const session = await requireSession('knowledge:read');
  const sources = await listSources(session.orgId);
  return (
    <>
      <PageHeader eyebrow="Knowledge base" title="Approved knowledge" description="Employees answer business questions only from what is here, and show which source they used." />
      <KnowledgeManager sources={sources} canEdit={can(session.role, 'knowledge:write')} staleAfterDays={STALE_AFTER_DAYS} semantic={getEmbeddingProvider().semantic} />
    </>
  );
}
