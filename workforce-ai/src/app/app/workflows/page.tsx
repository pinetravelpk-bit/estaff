import { PageHeader } from '@/components/ui';
import { WorkflowManager } from '@/components/workflow-manager';
import { requireSession } from '@/lib/page-session';
import { can } from '@/server/auth/rbac';
import { config } from '@/server/config';
import { listRuns, listWorkflows } from '@/server/workflows';

export const metadata = { title: 'Workflows' };

export default async function WorkflowsPage() {
  const session = await requireSession('workflows:read');
  const [workflows, runs] = await Promise.all([listWorkflows(session.orgId), listRuns(session.orgId)]);
  return (
    <>
      <PageHeader eyebrow="Automation" title="Workflows" description="Simple rules that create tasks or drafts for your team. Each event runs a workflow once, even if it is retried." />
      <WorkflowManager workflows={workflows} runs={runs} canWrite={can(session.role, 'workflows:write')} canRun={can(session.role, 'workflows:run')} queueMode={config.queueMode} />
    </>
  );
}
