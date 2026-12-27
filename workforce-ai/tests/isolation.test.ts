import { describe, expect, it } from 'vitest';
import { activeAgent, Client, newTenant, tomorrowAt } from './helpers';

/** Tenant A builds up records; tenant B must not be able to see, change or search any of them. */
describe('tenant isolation', () => {
  it('returns 404 for every cross-tenant read, write and action', async () => {
    const a = (await newTenant('Tenant A')).client;
    const b = (await newTenant('Tenant B')).client;

    await a.patch('/billing/plan', { plan: 'professional' });
    const agentId = await activeAgent(a, { capture_lead: { enabled: true, approval: 'required' } });
    const source = (await a.post('/knowledge/sources', { title: 'A secrets', content: 'The private launch code for tenant A is zebra-forty-two.' })).data;
    const chat = (await a.post(`/agents/${agentId}/chat`, { message: 'My email is lead@example.com, what is the launch code?' })).data;
    const conversationId = chat.conversationId;
    const taskId = chat.actions[0].ref.id;
    const lead = (await a.post('/leads', { name: 'A lead', email: 'alead@example.com' })).data.lead;
    const appointment = (await a.post('/appointments', { title: 'A meeting', person: 'Guest', startsAt: tomorrowAt(10, 5).toISOString() })).data;
    const workflow = (await a.post('/workflows', { name: 'A flow', action: 'create_task', template: 'Do {{input}}' })).data;
    const versions = (await a.get(`/agents/${agentId}/versions`)).data;
    const invitation = (await a.post('/invitations', { email: 'someone@example.test', role: 'operator' })).data;
    const members = (await a.get('/members')).data;

    // B's lists are empty: nothing of A's leaks into collection endpoints.
    for (const path of ['/agents', '/knowledge/sources', '/conversations', '/leads', '/appointments', '/tasks', '/workflows', '/workflow-runs', '/invitations']) {
      expect((await b.get(path)).data, path).toEqual([]);
    }
    expect((await b.get('/members')).data).toHaveLength(1);
    expect((await b.get('/audit')).data.every((entry: any) => entry.action !== 'knowledge.created')).toBe(true);

    // Direct access by id: every one is "not found", never "forbidden" (existence is not revealed).
    const attempts: Array<[string, string, unknown?]> = [
      ['GET', `/agents/${agentId}`],
      ['PATCH', `/agents/${agentId}`, { name: 'Stolen' }],
      ['POST', `/agents/${agentId}/deploy`],
      ['POST', `/agents/${agentId}/pause`],
      ['POST', `/agents/${agentId}/archive`],
      ['GET', `/agents/${agentId}/versions`],
      ['POST', `/agents/${agentId}/rollback`, { versionId: versions[0].id }],
      ['POST', `/agents/${agentId}/test`, { message: 'launch code?' }],
      ['POST', `/agents/${agentId}/chat`, { message: 'launch code?' }],
      ['GET', `/knowledge/sources/${source.id}`],
      ['PATCH', `/knowledge/sources/${source.id}`, { title: 'Stolen' }],
      ['POST', `/knowledge/sources/${source.id}/reindex`],
      ['DELETE', `/knowledge/sources/${source.id}`],
      ['GET', `/conversations/${conversationId}`],
      ['POST', `/conversations/${conversationId}/handover`, { action: 'take_over' }],
      ['POST', `/conversations/${conversationId}/messages`, { content: 'hello' }],
      ['PATCH', `/leads/${lead.id}`, { stage: 'lost' }],
      ['PATCH', `/appointments/${appointment.id}`, { status: 'cancelled' }],
      ['POST', `/tasks/${taskId}/approve`],
      ['POST', `/tasks/${taskId}/reject`],
      ['PATCH', `/workflows/${workflow.id}`, { enabled: false }],
      ['POST', `/workflows/${workflow.id}/run`, { input: 'x' }],
      ['DELETE', `/workflows/${workflow.id}`],
      ['DELETE', `/invitations/${invitation.id}`],
      ['PATCH', `/members/${members[0].userId}`, { role: 'analyst' }],
      ['DELETE', `/members/${members[0].userId}`],
    ];
    for (const [method, path, body] of attempts) {
      const response = await b.request(method, path, body);
      expect(response.status, `${method} ${path}`).toBe(404);
    }

    // Nothing of A's changed.
    expect((await a.get(`/agents/${agentId}`)).data).toMatchObject({ name: 'AI Receptionist', status: 'active' });
    expect((await a.get('/tasks')).data.find((task: any) => task.id === taskId).status).toBe('awaiting_approval');
    expect((await a.get('/leads')).data.find((row: any) => row.id === lead.id).stage).toBe('new');
  });

  it('never retrieves another tenant\'s knowledge, in search or in chat', async () => {
    const a = (await newTenant('Tenant A2')).client;
    const b = (await newTenant('Tenant B2')).client;
    const secret = (await a.post('/knowledge/sources', { title: 'Pricing', content: 'Our confidential wholesale price is 1234 rupees per unit.' })).data;
    expect((await a.post('/knowledge/search', { query: 'wholesale price' })).data[0]).toMatchObject({ title: 'Pricing' });

    expect((await b.post('/knowledge/search', { query: 'wholesale price' })).data).toEqual([]);
    const agentB = await activeAgent(b);
    const answer = (await b.post(`/agents/${agentB}/chat`, { message: 'What is the confidential wholesale price?' })).data;
    expect(answer.citations).toEqual([]);
    expect(answer.answer).not.toContain('1234');

    // B cannot point its employee at A's source either.
    const scoped = await b.patch(`/agents/${agentB}`, { knowledgeScope: { mode: 'selected', sourceIds: [secret.id] } });
    expect(scoped.status).toBe(404);
  });

  it('limits an employee to its selected sources', async () => {
    const { client } = await newTenant('Scoped');
    const hours = (await client.post('/knowledge/sources', { title: 'Opening hours', content: 'The office is open Monday to Friday from 9am to 6pm.' })).data;
    await client.post('/knowledge/sources', { title: 'Salary bands', content: 'Internal salary bands for managers start at 300,000 rupees.' });
    const agentId = await activeAgent(client);

    expect((await client.post(`/agents/${agentId}/chat`, { message: 'What are the salary bands for managers?' })).data.citations).toHaveLength(1);
    await client.patch(`/agents/${agentId}`, { knowledgeScope: { mode: 'selected', sourceIds: [hours.id] } });
    // Saved but not yet published: live conversations still use the pinned version.
    expect((await client.post(`/agents/${agentId}/chat`, { message: 'What are the salary bands for managers?' })).data.citations).toHaveLength(1);
    await client.post(`/agents/${agentId}/deploy`);
    const scoped = (await client.post(`/agents/${agentId}/chat`, { message: 'What are the salary bands for managers?' })).data;
    expect(scoped.citations).toEqual([]);
    expect(scoped.answer).not.toContain('300,000');
    expect((await client.post(`/agents/${agentId}/chat`, { message: 'When is the office open?' })).data.citations[0].title).toBe('Opening hours');
  });

  it('only switches to organizations the user belongs to', async () => {
    const a = await newTenant('Switch A');
    const b = await newTenant('Switch B');
    const orgB = (await b.client.get('/me')).data.organization.id;
    expect((await a.client.post('/organizations/switch', { orgId: orgB })).status).toBe(404);
    expect((await a.client.get('/me')).data.organization.name).toBe('Switch A');
  });

  it('rejects a forged or malformed session cookie', async () => {
    const forged = new Client();
    forged.cookie = `wf_session=${'a'.repeat(64)}`;
    expect((await forged.get('/me')).status).toBe(401);
    forged.cookie = "wf_session=' OR 1=1 --";
    expect((await forged.get('/agents')).status).toBe(401);
  });
});
