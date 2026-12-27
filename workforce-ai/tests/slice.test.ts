import { describe, expect, it } from 'vitest';
import { Client, newTenant, PASSWORD, tomorrowAt } from './helpers';

/**
 * The vertical slice from the brief, end to end through the real API and database:
 * sign up → tenant → employee → knowledge → sandbox → activate → live chat with citations →
 * lead capture → appointment request → task approval → usage.
 */
describe('vertical slice', () => {
  it('runs the whole journey for one organization', async () => {
    const anonymous = new Client();
    expect((await anonymous.get('/analytics/overview')).status).toBe(401);
    expect((await anonymous.get('/health')).data).toMatchObject({ ok: true, aiProvider: 'offline' });

    // Sign up creates the user, the organization and an owner membership.
    const { client, email } = await newTenant('Pine Park Hotel');
    const me = await client.get('/me');
    expect(me.data).toMatchObject({ role: 'owner', organization: { name: 'Pine Park Hotel', plan: 'starter' }, user: { email } });
    expect((await client.get('/templates')).data).toHaveLength(20);

    // Marketplace → a draft employee with no tools enabled.
    const created = await client.post('/agents', { templateId: 'reception' });
    expect(created.status).toBe(201);
    const agentId = created.data.id;
    let agent = (await client.get(`/agents/${agentId}`)).data;
    expect(agent).toMatchObject({ status: 'draft', currentVersion: 1, publishedVersion: null });
    expect(Object.values(agent.config.tools).every((tool: any) => tool.enabled === false)).toBe(true);

    // The Starter plan allows one employee; the limit is enforced by the server.
    const second = await client.post('/agents', { templateId: 'sales' });
    expect(second.status).toBe(409);
    expect(second.error?.code).toBe('plan_limit');

    // Knowledge is ingested (chunked, embedded, stored in pgvector) and becomes ready.
    const source = await client.post('/knowledge/sources', {
      title: 'Guest handbook',
      content: 'Breakfast is served from 7am to 10am in the garden café.\n\nCheck-in opens at 2pm and check-out is at noon.\n\nAirport pick-up costs 3,000 rupees and must be booked a day ahead.',
    });
    expect(source.status).toBe(201);
    expect(source.data).toMatchObject({ status: 'ready', embeddingModel: 'offline-hash-v1', flaggedChunks: 0 });
    expect(source.data.chunkCount).toBeGreaterThan(0);

    // A draft can be tested in the sandbox, but cannot take a live conversation.
    const sandbox = await client.post(`/agents/${agentId}/test`, { message: 'When is breakfast served?' });
    expect(sandbox.status).toBe(200);
    expect(sandbox.data.answer).toContain('7am to 10am');
    const notLive = await client.post(`/agents/${agentId}/chat`, { message: 'When is breakfast served?' });
    expect(notLive.status).toBe(409);
    expect(notLive.error?.code).toBe('agent_not_active');

    // Builder: enable tools. Lead capture runs on its own; appointment requests need a person.
    const edited = await client.patch(`/agents/${agentId}`, {
      tools: {
        capture_lead: { enabled: true, approval: 'auto' },
        request_appointment: { enabled: true, approval: 'required' },
        request_handover: { enabled: true, approval: 'auto' },
      },
      note: 'Enable tools',
    });
    expect(edited.data.version).toBe(2);
    agent = (await client.post(`/agents/${agentId}/deploy`)).data;
    expect(agent).toMatchObject({ status: 'active', publishedVersion: 2, hasUnpublishedChanges: false });

    // Live chat: grounded answer with a citation.
    const chat = await client.post(`/agents/${agentId}/chat`, { message: 'When is breakfast served?' });
    expect(chat.status).toBe(200);
    expect(chat.data.mode).toBe('offline');
    expect(chat.data.answer).toContain('Breakfast is served from 7am to 10am');
    expect(chat.data.citations[0]).toMatchObject({ title: 'Guest handbook', sourceId: source.data.id });
    const conversationId = chat.data.conversationId;

    // An unsupported question is not answered from thin air.
    const unknown = await client.post(`/agents/${agentId}/chat`, { message: 'Do you rent helicopters?', conversationId });
    expect(unknown.data.citations).toEqual([]);
    expect(unknown.data.answer).toMatch(/couldn't find/);

    // Lead capture (auto): the record exists before the customer is told so.
    const leadTurn = await client.post(`/agents/${agentId}/chat`, { message: 'My name is Sara Khan and my email is sara@example.com. I need a room for two nights.', conversationId });
    expect(leadTurn.data.actions).toHaveLength(1);
    expect(leadTurn.data.actions[0]).toMatchObject({ tool: 'capture_lead', outcome: 'executed', ref: { type: 'lead' } });
    expect(leadTurn.data.answer).toContain('saved your details');
    const leads = (await client.get('/leads')).data;
    expect(leads).toHaveLength(1);
    expect(leads[0]).toMatchObject({ name: 'Sara Khan', email: 'sara@example.com', source: 'chat', stage: 'new', conversationId });
    expect((await client.patch(`/leads/${leads[0].id}`, { stage: 'qualified' })).status).toBe(200);

    // Appointment request (approval required): nothing is booked, a task waits for a person.
    const when = tomorrowAt(9, 3);
    const stamp = `${when.toISOString().slice(0, 10)} 14:00`; // 14:00 Karachi = 09:00 UTC
    const apptTurn = await client.post(`/agents/${agentId}/chat`, { message: `I'd like to book an appointment on ${stamp}`, conversationId });
    expect(apptTurn.data.actions[0]).toMatchObject({ tool: 'request_appointment', outcome: 'awaiting_approval', ref: { type: 'task' } });
    expect(apptTurn.data.answer).toMatch(/not booked yet/);
    expect((await client.get('/appointments')).data).toHaveLength(0);

    const taskId = apptTurn.data.actions[0].ref.id;
    const tasks = (await client.get('/tasks')).data;
    expect(tasks.find((task: any) => task.id === taskId)).toMatchObject({ status: 'awaiting_approval', kind: 'tool_action' });

    // Approval executes the tool, verifies the record, then completes the task.
    const approved = await client.post(`/tasks/${taskId}/approve`, { note: 'Looks fine' });
    expect(approved.status).toBe(200);
    expect(approved.data).toMatchObject({ status: 'completed', result: { verified: true, ref: { type: 'appointment' } } });
    const appointments = (await client.get('/appointments')).data;
    expect(appointments).toHaveLength(1);
    expect(appointments[0]).toMatchObject({ status: 'requested', source: 'chat' });
    expect(new Date(appointments[0].startsAt).toISOString()).toBe(when.toISOString());
    // A decided task cannot be decided again.
    expect((await client.post(`/tasks/${taskId}/approve`)).status).toBe(409);
    expect((await client.post(`/tasks/${taskId}/reject`)).status).toBe(409);

    // Only a person confirms the appointment.
    const confirmed = await client.patch(`/appointments/${appointments[0].id}`, { status: 'confirmed' });
    expect(confirmed.data.status).toBe('confirmed');

    // Conversation history holds every turn with its citations and actions.
    const conversation = (await client.get(`/conversations/${conversationId}`)).data;
    expect(conversation.messages).toHaveLength(8);
    expect(conversation.messages.map((m: any) => m.role)).toEqual(['user', 'assistant', 'user', 'assistant', 'user', 'assistant', 'user', 'assistant']);

    // Usage: five AI requests (one sandbox, four live), counted on the server.
    const usage = (await client.get('/billing/usage')).data;
    expect(usage).toMatchObject({ used: 5, limit: 500, paymentMode: 'local-simulation-no-charge' });
    const overview = (await client.get('/analytics/overview')).data;
    expect(overview).toMatchObject({ employees: 1, activeEmployees: 1, leads: 1, appointmentsConfirmed: 1, awaitingApproval: 0, completedTasks: 1, requestsThisMonth: 5 });
    expect(overview.activity.length).toBeGreaterThan(5);

    // Plan simulation changes limits only; nothing is charged.
    const plan = await client.patch('/billing/plan', { plan: 'professional' });
    expect(plan.data).toMatchObject({ plan: 'professional', charged: false });
    expect((await client.post('/agents', { templateId: 'sales' })).status).toBe(201);
    expect((await client.patch('/billing/plan', { plan: 'starter' })).error?.code).toBe('plan_limit');

    // Sign out and back in.
    expect((await client.post('/auth/logout')).status).toBe(200);
    expect((await client.get('/me')).status).toBe(401);
    expect((await client.post('/auth/login', { email, password: 'wrong-password-1' })).status).toBe(401);
    expect((await client.post('/auth/login', { email, password: PASSWORD })).status).toBe(200);
    expect((await client.get('/agents')).data).toHaveLength(2);
  });
});
