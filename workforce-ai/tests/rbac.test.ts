import { describe, expect, it } from 'vitest';
import { activeAgent, Client, inviteMember, newTenant, PASSWORD, uniqueEmail } from './helpers';

describe('roles and invitations', () => {
  it('enforces each role on the server', async () => {
    const { client: owner } = await newTenant('Roles Inc');
    const agentId = await activeAgent(owner);
    await owner.post('/knowledge/sources', { title: 'FAQ', content: 'We are open every day from 9am to 5pm.' });
    const { client: admin } = await inviteMember(owner, 'admin');
    const { client: operator } = await inviteMember(owner, 'operator');
    const { client: analyst } = await inviteMember(owner, 'analyst');
    const { client: billing } = await inviteMember(owner, 'billing');
    expect((await owner.get('/members')).data).toHaveLength(5);

    // Operator: works conversations and records, cannot change employees, knowledge, members or the plan.
    expect((await operator.post(`/agents/${agentId}/chat`, { message: 'When are you open?' })).status).toBe(200);
    expect((await operator.post('/leads', { name: 'Walk-in', phone: '0300 1112223' })).status).toBe(201);
    expect((await operator.patch(`/agents/${agentId}`, { name: 'Renamed' })).status).toBe(403);
    expect((await operator.post(`/agents/${agentId}/test`, { message: 'hi' })).status).toBe(403);
    expect((await operator.post('/knowledge/sources', { title: 'x', content: 'y' })).status).toBe(403);
    expect((await operator.post('/invitations', { email: uniqueEmail(), role: 'admin' })).status).toBe(403);
    expect((await operator.patch('/billing/plan', { plan: 'business' })).status).toBe(403);
    expect((await operator.get('/audit')).status).toBe(403);
    expect((await operator.patch('/organizations/current', { name: 'Hacked' })).status).toBe(403);

    // Analyst: read-only.
    expect((await analyst.get('/agents')).status).toBe(200);
    expect((await analyst.get('/conversations')).status).toBe(200);
    expect((await analyst.get('/billing/usage')).status).toBe(200);
    expect((await analyst.post(`/agents/${agentId}/chat`, { message: 'hi' })).status).toBe(403);
    expect((await analyst.post('/leads', { name: 'x', phone: '0300 1112224' })).status).toBe(403);
    expect((await analyst.post('/workflows', { name: 'x', action: 'create_task', template: 'y' })).status).toBe(403);

    // Billing: plan and usage only — no customer conversations or records.
    expect((await billing.get('/billing/usage')).status).toBe(200);
    expect((await billing.patch('/billing/plan', { plan: 'professional' })).status).toBe(200);
    expect((await billing.get('/conversations')).status).toBe(403);
    expect((await billing.get('/leads')).status).toBe(403);
    expect((await billing.get('/agents')).status).toBe(403);
    expect((await billing.get('/knowledge/sources')).status).toBe(403);
    expect((await billing.get('/analytics/overview')).data.activity).toEqual([]);

    // Admin: manages the workspace but not billing or owners.
    expect((await admin.patch(`/agents/${agentId}`, { name: 'Front Desk' })).status).toBe(200);
    expect((await admin.patch('/billing/plan', { plan: 'business' })).status).toBe(403);
    expect((await admin.post('/invitations', { email: uniqueEmail(), role: 'owner' })).status).toBe(403);
    const members = (await owner.get('/members')).data;
    const ownerId = members.find((m: any) => m.role === 'owner').userId;
    const adminId = members.find((m: any) => m.role === 'admin').userId;
    const operatorId = members.find((m: any) => m.role === 'operator').userId;
    expect((await admin.patch(`/members/${ownerId}`, { role: 'analyst' })).status).toBe(403);
    expect((await admin.delete(`/members/${ownerId}`)).status).toBe(403);
    expect((await admin.patch(`/members/${operatorId}`, { role: 'owner' })).status).toBe(403);
    // Nobody can change their own role, so nobody can promote themselves.
    expect((await admin.patch(`/members/${adminId}`, { role: 'owner' })).status).toBe(403);
    expect((await owner.patch(`/members/${ownerId}`, { role: 'admin' })).status).toBe(403);
    expect((await admin.patch(`/members/${operatorId}`, { role: 'analyst' })).status).toBe(200);

    // A role change applies on the very next request; removal ends access immediately.
    expect((await operator.post('/leads', { name: 'After demotion', phone: '0300 1112225' })).status).toBe(403);
    expect((await owner.delete(`/members/${operatorId}`)).status).toBe(200);
    expect((await operator.get('/agents')).status).toBe(401);
  });

  it('keeps at least one owner', async () => {
    const { client: owner } = await newTenant('Owners Ltd');
    const second = await inviteMember(owner, 'owner');
    const members = (await owner.get('/members')).data;
    const firstId = members[0].userId;
    const secondId = members[1].userId;
    expect((await second.client.patch(`/members/${firstId}`, { role: 'admin' })).status).toBe(200);
    // The remaining owner cannot be demoted or removed by an admin, and cannot demote themselves.
    expect((await owner.delete(`/members/${secondId}`)).status).toBe(403);
    expect((await second.client.patch(`/members/${secondId}`, { role: 'admin' })).status).toBe(403);
  });

  it('invitation links are single-use, expire on revoke and never carry the role in the request', async () => {
    const { client: owner } = await newTenant('Invites Co');
    const email = uniqueEmail('invitee');
    const invitation = (await owner.post('/invitations', { email, role: 'analyst' })).data;
    const token = invitation.link.split('/invite/')[1];
    expect(invitation.link).toMatch(/^http:\/\/localhost:3000\/invite\/[a-f0-9]{64}$/);
    expect((await owner.get('/invitations')).data).toHaveLength(1);

    const visitor = new Client();
    expect((await visitor.get(`/invitations/lookup/${token}`)).data).toMatchObject({ organization: 'Invites Co', email, role: 'analyst', hasAccount: false });
    expect((await visitor.post(`/invitations/accept/${token}`, { name: 'New Person', password: 'short' })).status).toBe(400);
    // Extra fields such as "role" are ignored: the invitation decides the role.
    const accepted = await visitor.request('POST', `/invitations/accept/${token}`, { name: 'New Person', password: PASSWORD, role: 'owner' });
    expect(accepted.status).toBe(200);
    expect((await visitor.get('/me')).data.role).toBe('analyst');
    // Second use fails.
    expect((await new Client().post(`/invitations/accept/${token}`, { name: 'Other', password: PASSWORD })).status).toBe(404);
    expect((await owner.get('/invitations')).data).toHaveLength(0);
    expect((await owner.post('/invitations', { email, role: 'operator' })).status).toBe(409);

    // A revoked link stops working.
    const revoked = (await owner.post('/invitations', { email: uniqueEmail(), role: 'operator' })).data;
    expect((await owner.delete(`/invitations/${revoked.id}`)).status).toBe(200);
    expect((await new Client().get(`/invitations/lookup/${revoked.link.split('/invite/')[1]}`)).status).toBe(404);
    expect((await new Client().get('/invitations/lookup/not-a-token')).status).toBe(404);
  });

  it('lets an existing account join a second organization and switch between them', async () => {
    const first = await newTenant('First Org');
    const { client: secondOwner } = await newTenant('Second Org');
    const invitation = (await secondOwner.post('/invitations', { email: first.email, role: 'operator' })).data;
    const token = invitation.link.split('/invite/')[1];
    expect((await new Client().get(`/invitations/lookup/${token}`)).data.hasAccount).toBe(true);
    // The existing account must prove its password.
    expect((await new Client().post(`/invitations/accept/${token}`, { password: 'wrong-password-99' })).status).toBe(401);
    const joined = new Client();
    expect((await joined.post(`/invitations/accept/${token}`, { password: PASSWORD })).status).toBe(200);
    const me = (await joined.get('/me')).data;
    expect(me).toMatchObject({ role: 'operator', organization: { name: 'Second Org' } });
    expect(me.organizations.map((org: any) => org.name).sort()).toEqual(['First Org', 'Second Org']);
    const firstOrgId = me.organizations.find((org: any) => org.name === 'First Org').id;
    expect((await joined.post('/organizations/switch', { orgId: firstOrgId })).status).toBe(200);
    expect((await joined.get('/me')).data).toMatchObject({ role: 'owner', organization: { name: 'First Org' } });
  });
});
