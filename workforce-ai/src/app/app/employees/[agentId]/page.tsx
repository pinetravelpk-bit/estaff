import { notFound } from 'next/navigation';
import { EmployeeBuilder } from '@/components/employee-builder';
import { requireSession } from '@/lib/page-session';
import { getAgent, listVersions } from '@/server/agents';
import { can } from '@/server/auth/rbac';
import { ApiError } from '@/server/errors';
import { listSources } from '@/server/knowledge';
import { TOOLS } from '@/server/tools/registry';

export const metadata = { title: 'AI employee' };

export default async function EmployeePage({ params }: { params: Promise<{ agentId: string }> }) {
  const session = await requireSession('agents:read');
  const { agentId } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(agentId)) notFound();
  const agent = await getAgent(session.orgId, agentId).catch((error) => {
    if (error instanceof ApiError && error.status === 404) notFound();
    throw error;
  });
  if (agent.status === 'archived') notFound();
  const [versions, sources] = await Promise.all([listVersions(session.orgId, agentId), listSources(session.orgId)]);

  return (
    <EmployeeBuilder
      agent={{
        id: agent.id,
        name: agent.name,
        department: agent.department,
        status: agent.status,
        config: agent.config,
        currentVersion: agent.currentVersion,
        publishedVersion: agent.publishedVersion,
        hasUnpublishedChanges: agent.hasUnpublishedChanges,
      }}
      sources={sources.map(({ id, title, status, visibility }) => ({ id, title, status, visibility }))}
      versions={versions}
      tools={Object.values(TOOLS).map(({ id, title, description }) => ({ id, title, description }))}
      canEdit={can(session.role, 'agents:write')}
      canChat={can(session.role, 'conversations:write')}
    />
  );
}
