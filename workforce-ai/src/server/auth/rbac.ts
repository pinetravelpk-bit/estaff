export const ROLES = ['owner', 'admin', 'operator', 'analyst', 'billing'] as const;
export type Role = (typeof ROLES)[number];

export const ROLE_LABELS: Record<Role, string> = {
  owner: 'Owner',
  admin: 'Admin',
  operator: 'Operator',
  analyst: 'Analyst',
  billing: 'Billing',
};

export const ROLE_DESCRIPTIONS: Record<Role, string> = {
  owner: 'Full control, including members, billing and deleting data.',
  admin: 'Manages employees, knowledge, workflows and members (cannot change owners or billing).',
  operator: 'Works the inbox: chats, handovers, leads, appointments and approvals.',
  analyst: 'Read-only access to employees, conversations, records and usage.',
  billing: 'Sees usage and manages the plan. No access to conversations or customer records.',
};

const everyone: readonly Role[] = ROLES;
const managers: readonly Role[] = ['owner', 'admin'];
const staff: readonly Role[] = ['owner', 'admin', 'operator'];
const readers: readonly Role[] = ['owner', 'admin', 'operator', 'analyst'];

/** Single source of truth for who may do what. Checked on the server for every API route and page. */
export const PERMISSIONS = {
  'org:read': everyone,
  'org:manage': managers,
  'members:read': everyone,
  'members:manage': managers,
  'agents:read': readers,
  'agents:write': managers,
  'knowledge:read': readers,
  'knowledge:write': managers,
  'conversations:read': readers,
  'conversations:write': staff,
  'crm:read': readers,
  'crm:write': staff,
  'appointments:read': readers,
  'appointments:write': staff,
  'tasks:read': readers,
  'tasks:decide': staff,
  'workflows:read': readers,
  'workflows:write': managers,
  'workflows:run': staff,
  'usage:read': ['owner', 'admin', 'analyst', 'billing'],
  'billing:manage': ['owner', 'billing'],
  'audit:read': managers,
} as const satisfies Record<string, readonly Role[]>;

export type Permission = keyof typeof PERMISSIONS;

export function can(role: string, permission: Permission): boolean {
  return (PERMISSIONS[permission] as readonly string[]).includes(role);
}

export function isRole(value: unknown): value is Role {
  return typeof value === 'string' && (ROLES as readonly string[]).includes(value);
}
