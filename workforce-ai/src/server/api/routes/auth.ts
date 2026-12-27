import { z } from 'zod';
import { ROLES, type Role } from '../../auth/rbac';
import { destroySession, sessionCookie } from '../../auth/session';
import { config } from '../../config';
import { listAudit } from '../../audit';
import { integrationCatalogue } from '../../integrations';
import {
  acceptInvitation,
  changeMemberRole,
  createInvitation,
  describeInvitation,
  listInvitations,
  listMembers,
  listMyOrganizations,
  login,
  register,
  removeMember,
  revokeInvitation,
  setPlan,
  switchOrganization,
  updateOrganization,
} from '../../orgs';
import { overview } from '../../overview';
import { PLAN_IDS, PLANS, planOf, type PlanId } from '../../plans';
import { rateLimit } from '../../ratelimit';
import { isValidTimeZone } from '../../time';
import { usageSummary } from '../../usage';
import { can } from '../../auth/rbac';
import { created, publicRoute, route } from '../router';


const email = z.string().trim().toLowerCase().email('Enter a valid email address').max(150);
const password = z.string().min(10, 'Use a password of at least 10 characters').max(128);
const role = z.enum(ROLES);

publicRoute('GET', '/health', {}, () => ({ ok: true, aiProvider: config.aiProvider, embeddings: config.embeddingsProvider, queue: config.queueMode }));

publicRoute(
  'POST',
  '/auth/register',
  { body: z.object({ name: z.string().trim().min(1, 'Your name is required').max(120), organization: z.string().trim().min(1, 'Organization name is required').max(120), email, password }) },
  async ({ body, ip, setCookie }) => {
    rateLimit(`auth:${ip}`, 10);
    setCookie(sessionCookie(await register(body)));
    return created({ ok: true });
  },
);

publicRoute('POST', '/auth/login', { body: z.object({ email, password: z.string().min(1).max(128) }) }, async ({ body, ip, setCookie }) => {
  rateLimit(`auth:${ip}`, 10);
  setCookie(sessionCookie(await login(body)));
  return { ok: true };
});

publicRoute('POST', '/auth/logout', {}, async ({ token, setCookie }) => {
  await destroySession(token);
  setCookie(sessionCookie(null));
  return { ok: true };
});

publicRoute('GET', '/invitations/lookup/:token', {}, async ({ params, ip }) => {
  rateLimit(`invite:${ip}`, 20);
  return describeInvitation(params.token);
});

publicRoute(
  'POST',
  '/invitations/accept/:token',
  { body: z.object({ name: z.string().trim().max(120).optional(), password: z.string().min(1).max(128) }) },
  async ({ params, body, ip, setCookie }) => {
    rateLimit(`auth:${ip}`, 10);
    setCookie(sessionCookie(await acceptInvitation(params.token, body)));
    return { ok: true };
  },
);

route('GET', '/me', { permission: null }, async ({ session }) => ({
  user: { id: session.userId, name: session.userName, email: session.email },
  organization: { id: session.orgId, name: session.orgName, plan: session.plan, timezone: session.timezone },
  role: session.role,
  organizations: await listMyOrganizations(session.userId),
  aiProvider: config.aiProvider,
}));

route('POST', '/organizations/switch', { permission: null, body: z.object({ orgId: z.string().uuid() }) }, async ({ session, body }) => {
  await switchOrganization(session, body.orgId);
  return { ok: true };
});

route('GET', '/organizations/current', { permission: 'org:read' }, ({ session }) => ({
  id: session.orgId,
  name: session.orgName,
  plan: session.plan,
  timezone: session.timezone,
}));

route(
  'PATCH',
  '/organizations/current',
  {
    permission: 'org:manage',
    body: z.object({
      name: z.string().trim().min(1).max(120).optional(),
      timezone: z.string().trim().max(60).refine(isValidTimeZone, 'Unknown timezone').optional(),
    }),
  },
  async ({ session, body }) => {
    await updateOrganization(session, body);
    return { ok: true };
  },
);

route('GET', '/members', { permission: 'members:read' }, ({ session }) => listMembers(session.orgId));

route('PATCH', '/members/:userId', { permission: 'members:manage', body: z.object({ role }) }, async ({ session, params, body }) => {
  await changeMemberRole(session, params.userId, body.role as Role);
  return { ok: true };
});

route('DELETE', '/members/:userId', { permission: 'members:manage' }, async ({ session, params }) => {
  await removeMember(session, params.userId);
  return { ok: true };
});

route('GET', '/invitations', { permission: 'members:manage' }, ({ session }) => listInvitations(session.orgId));

route('POST', '/invitations', { permission: 'members:manage', body: z.object({ email, role }) }, async ({ session, body }) =>
  created(await createInvitation(session, { email: body.email, role: body.role as Role })),
);

route('DELETE', '/invitations/:invitationId', { permission: 'members:manage' }, async ({ session, params }) => {
  await revokeInvitation(session, params.invitationId);
  return { ok: true };
});

route('GET', '/analytics/overview', { permission: 'org:read' }, ({ session }) =>
  overview(session.orgId, { includeActivity: can(session.role, 'audit:read') }),
);

route('GET', '/billing/usage', { permission: 'usage:read' }, async ({ session }) => ({
  plan: session.plan,
  plans: PLANS,
  paymentMode: 'local-simulation-no-charge',
  ...(await usageSummary(session.orgId, session.plan)),
}));

route('PATCH', '/billing/plan', { permission: 'billing:manage', body: z.object({ plan: z.enum(PLAN_IDS as [PlanId, ...PlanId[]]) }) }, async ({ session, body }) => {
  await setPlan(session, body.plan, planOf(body.plan).employees);
  return { ok: true, plan: body.plan, charged: false };
});

route('GET', '/audit', { permission: 'audit:read' }, ({ session }) => listAudit(session.orgId, 200));

route('GET', '/integrations', { permission: 'org:read' }, () => integrationCatalogue());
