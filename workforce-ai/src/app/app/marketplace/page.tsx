import { Marketplace } from '@/components/marketplace';
import { PageHeader } from '@/components/ui';
import { requireSession } from '@/lib/page-session';
import { listAgents } from '@/server/agents';
import { can } from '@/server/auth/rbac';
import { planOf } from '@/server/plans';
import { TEMPLATES } from '@/server/templates';

export const metadata = { title: 'Marketplace' };

export default async function MarketplacePage() {
  const session = await requireSession('agents:read');
  const agents = await listAgents(session.orgId);
  const plan = planOf(session.plan);
  return (
    <>
      <PageHeader
        eyebrow="Marketplace"
        title="Role templates"
        description="A template is a starting job description for the same engine. Configuring one creates a draft employee with every tool switched off."
      />
      <Marketplace templates={TEMPLATES} canCreate={can(session.role, 'agents:write')} slotsLeft={plan.employees - agents.length} planName={plan.name} />
    </>
  );
}
