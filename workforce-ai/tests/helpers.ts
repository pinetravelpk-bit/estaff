import { randomUUID } from 'node:crypto';
import { handleApi } from '../src/server/api';

export type ApiResponse<T = any> = { status: number; data: T; error?: { code: string; message: string; details?: unknown }; raw: Response };

/** A signed-in browser, minus the browser: it keeps the session cookie and calls the API module directly. */
export class Client {
  cookie = '';

  async request<T = any>(method: string, path: string, body?: unknown, headers: Record<string, string> = {}): Promise<ApiResponse<T>> {
    const response = await handleApi(
      new Request(`http://localhost:3000/api/v1${path}`, {
        method,
        headers: {
          ...(body !== undefined ? { 'content-type': 'application/json' } : {}),
          ...(this.cookie ? { cookie: this.cookie } : {}),
          ...headers,
        },
        body: body !== undefined ? JSON.stringify(body) : undefined,
      }),
    );
    for (const cookie of response.headers.getSetCookie()) {
      if (cookie.startsWith('wf_session=')) this.cookie = cookie.split(';')[0] === 'wf_session=' ? '' : cookie.split(';')[0];
    }
    const isJson = response.headers.get('content-type')?.includes('application/json');
    const payload = isJson ? await response.clone().json() : {};
    return { status: response.status, data: payload.data, error: payload.error, raw: response };
  }

  get = <T = any>(path: string) => this.request<T>('GET', path);
  post = <T = any>(path: string, body: unknown = {}, headers?: Record<string, string>) => this.request<T>('POST', path, body, headers);
  patch = <T = any>(path: string, body: unknown = {}) => this.request<T>('PATCH', path, body);
  delete = <T = any>(path: string) => this.request<T>('DELETE', path);
}

export const uniqueEmail = (prefix = 'user') => `${prefix}-${randomUUID().slice(0, 8)}@example.test`;
export const PASSWORD = 'correct-horse-battery';

/** Registers a new owner with a fresh organization. */
export async function newTenant(name = 'Test Org') {
  const client = new Client();
  const email = uniqueEmail('owner');
  const response = await client.post('/auth/register', { name: 'Owner', organization: name, email, password: PASSWORD });
  if (response.status !== 201) throw new Error(`register failed: ${JSON.stringify(response.error)}`);
  return { client, email };
}

/** Invites a new member with the given role and returns their signed-in client. */
export async function inviteMember(owner: Client, role: string) {
  const email = uniqueEmail(role);
  const invitation = await owner.post('/invitations', { email, role });
  if (invitation.status !== 201) throw new Error(`invite failed: ${JSON.stringify(invitation.error)}`);
  const token = invitation.data.link.split('/invite/')[1];
  const member = new Client();
  const accepted = await member.post(`/invitations/accept/${token}`, { name: `${role} member`, password: PASSWORD });
  if (accepted.status !== 200) throw new Error(`accept failed: ${JSON.stringify(accepted.error)}`);
  return { client: member, email, token };
}

/** Creates an agent from a template, enables the given tools and activates it. */
export async function activeAgent(client: Client, tools: Record<string, { enabled: boolean; approval: 'auto' | 'required' }> = {}, templateId = 'reception') {
  const created = await client.post('/agents', { templateId });
  if (created.status !== 201) throw new Error(`agent create failed: ${JSON.stringify(created.error)}`);
  const base = {
    capture_lead: { enabled: false, approval: 'required' },
    request_appointment: { enabled: false, approval: 'required' },
    request_handover: { enabled: false, approval: 'auto' },
  };
  if (Object.keys(tools).length) await client.patch(`/agents/${created.data.id}`, { tools: { ...base, ...tools } });
  const deployed = await client.post(`/agents/${created.data.id}/deploy`);
  if (deployed.status !== 200) throw new Error(`deploy failed: ${JSON.stringify(deployed.error)}`);
  return created.data.id as string;
}

export const tomorrowAt = (hour: number, daysAhead = 1) => {
  const date = new Date(Date.now() + daysAhead * 86_400_000);
  date.setUTCHours(hour, 0, 0, 0);
  return date;
};
