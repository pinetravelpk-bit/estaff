import { TeamManager } from '@/components/team-manager';
import { PageHeader } from '@/components/ui';
import { requireSession } from '@/lib/page-session';
import { can, ROLE_DESCRIPTIONS, ROLE_LABELS, ROLES } from '@/server/auth/rbac';
import { listInvitations, listMembers } from '@/server/orgs';

export const metadata = { title: 'Team' };

export default async function TeamPage() {
  const session = await requireSession('members:read');
  const canManage = can(session.role, 'members:manage');
  const [members, invitations] = await Promise.all([listMembers(session.orgId), canManage ? listInvitations(session.orgId) : Promise.resolve([])]);
  return (
    <>
      <PageHeader eyebrow="Organization" title="Team" description="Who can sign in to this organization and what they are allowed to do." />
      <TeamManager
        members={members}
        invitations={invitations}
        roles={ROLES.map((id) => ({ id, label: ROLE_LABELS[id], description: ROLE_DESCRIPTIONS[id] }))}
        me={session.userId}
        myRole={session.role}
        canManage={canManage}
      />
    </>
  );
}
