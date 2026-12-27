import { LeadBoard } from '@/components/lead-board';
import { PageHeader } from '@/components/ui';
import { requireSession } from '@/lib/page-session';
import { can } from '@/server/auth/rbac';
import { LEAD_STAGES, listLeads } from '@/server/crm';

export const metadata = { title: 'Leads' };

export default async function LeadsPage() {
  const session = await requireSession('crm:read');
  const leads = await listLeads(session.orgId);
  return (
    <>
      <PageHeader eyebrow="CRM" title="Leads" description="People who asked to be contacted. The same email or phone number is kept as one contact." />
      <LeadBoard leads={leads} stages={LEAD_STAGES} canWrite={can(session.role, 'crm:write')} />
    </>
  );
}
