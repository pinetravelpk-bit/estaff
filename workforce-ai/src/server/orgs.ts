import { randomBytes } from 'node:crypto';
import { and, asc, desc, eq, gt, isNull, sql } from 'drizzle-orm';
import { audit } from './audit';
import { hashPassword, verifyPassword } from './auth/password';
import { isRole, type Role } from './auth/rbac';
import { createSession, destroyUserSessionsForOrg, sha256, type Session } from './auth/session';
import { config } from './config';
import { getDb, schema } from './db/client';
import { ApiError, badRequest, conflict, forbidden, notFound, pgCode, unauthorized } from './errors';

const { organizations, users, memberships, invitations, sessions } = schema;

export async function register(input: { name: string; email: string; password: string; organization: string }) {
  const email = input.email.toLowerCase();
  const passwordHash = await hashPassword(input.password);
  try {
    const { userId, orgId } = await getDb().transaction(async (tx) => {
      const [org] = await tx.insert(organizations).values({ name: input.organization }).returning();
      const [user] = await tx.insert(users).values({ email, name: input.name, passwordHash }).returning();
      await tx.insert(memberships).values({ orgId: org.id, userId: user.id, role: 'owner' });
      await audit(org.id, { type: 'user', userId: user.id }, 'organization.created', { type: 'organization', id: org.id, summary: org.name }, tx);
      return { userId: user.id, orgId: org.id };
    });
    return createSession(userId, orgId);
  } catch (error) {
    if (pgCode(error) === '23505') throw conflict('An account with this email already exists. Sign in instead.', 'email_taken');
    throw error;
  }
}

// A fixed hash to compare against when the email is unknown, so response time does not reveal whether an account exists.
let dummyHash: Promise<string> | null = null;

export async function login(input: { email: string; password: string }) {
  const [user] = await getDb().select().from(users).where(eq(users.email, input.email.toLowerCase())).limit(1);
  dummyHash ??= hashPassword('not-a-real-password');
  const ok = await verifyPassword(input.password, user?.passwordHash ?? (await dummyHash));
  if (!user || !ok) throw unauthorized('Incorrect email or password');
  const [membership] = await getDb()
    .select({ orgId: memberships.orgId })
    .from(memberships)
    .where(eq(memberships.userId, user.id))
    .orderBy(asc(memberships.createdAt))
    .limit(1);
  if (!membership) throw new ApiError(403, 'no_organization', 'This account no longer belongs to any organization.');
  return createSession(user.id, membership.orgId);
}

export async function listMyOrganizations(userId: string) {
  return getDb()
    .select({ id: organizations.id, name: organizations.name, role: memberships.role })
    .from(memberships)
    .innerJoin(organizations, eq(organizations.id, memberships.orgId))
    .where(eq(memberships.userId, userId))
    .orderBy(asc(organizations.name));
}

/** Tenant switching: the session is re-pointed only if the user really is a member of the target. */
export async function switchOrganization(session: Session, orgId: string) {
  const [membership] = await getDb()
    .select({ orgId: memberships.orgId })
    .from(memberships)
    .where(and(eq(memberships.userId, session.userId), eq(memberships.orgId, orgId)))
    .limit(1);
  if (!membership) throw notFound('Organization not found');
  await getDb().update(sessions).set({ orgId }).where(eq(sessions.tokenHash, session.tokenHash));
}

export async function updateOrganization(session: Session, patch: { name?: string; timezone?: string }) {
  await getDb().update(organizations).set(patch).where(eq(organizations.id, session.orgId));
  await audit(session.orgId, { type: 'user', userId: session.userId }, 'organization.updated', { type: 'organization', id: session.orgId, summary: Object.keys(patch).join(', ') });
}

export async function setPlan(session: Session, plan: string, employeeLimit: number) {
  const [{ count }] = await getDb()
    .select({ count: sql<number>`count(*)` })
    .from(schema.agents)
    .where(and(eq(schema.agents.orgId, session.orgId), sql`${schema.agents.status} <> 'archived'`));
  if (Number(count) > employeeLimit) {
    throw conflict(`You have ${count} AI employees; this plan allows ${employeeLimit}. Archive some first.`, 'plan_limit');
  }
  await getDb().update(organizations).set({ plan }).where(eq(organizations.id, session.orgId));
  await audit(session.orgId, { type: 'user', userId: session.userId }, 'billing.plan_simulated', { type: 'organization', id: session.orgId, summary: plan });
}

// ── Members ─────────────────────────────────────────────────────────────────

export async function listMembers(orgId: string) {
  return getDb()
    .select({ userId: users.id, name: users.name, email: users.email, role: memberships.role, joinedAt: memberships.createdAt })
    .from(memberships)
    .innerJoin(users, eq(users.id, memberships.userId))
    .where(eq(memberships.orgId, orgId))
    .orderBy(asc(memberships.createdAt));
}

async function ownerCount(orgId: string) {
  const [{ count }] = await getDb()
    .select({ count: sql<number>`count(*)` })
    .from(memberships)
    .where(and(eq(memberships.orgId, orgId), eq(memberships.role, 'owner')));
  return Number(count);
}

/** Only an owner may grant or touch the owner role; nobody may change their own role. */
function assertMayAssign(actorRole: Role, targetCurrentRole: string | null, newRole: Role | null) {
  if (actorRole !== 'owner' && (targetCurrentRole === 'owner' || newRole === 'owner')) {
    throw forbidden('Only an owner can add, change or remove an owner.');
  }
}

export async function changeMemberRole(session: Session, userId: string, role: Role) {
  if (userId === session.userId) throw forbidden('You cannot change your own role.');
  const [member] = await getDb()
    .select()
    .from(memberships)
    .where(and(eq(memberships.orgId, session.orgId), eq(memberships.userId, userId)))
    .limit(1);
  if (!member) throw notFound('Member not found');
  assertMayAssign(session.role, member.role, role);
  if (member.role === 'owner' && role !== 'owner' && (await ownerCount(session.orgId)) <= 1) {
    throw conflict('An organization needs at least one owner.');
  }
  await getDb()
    .update(memberships)
    .set({ role })
    .where(and(eq(memberships.orgId, session.orgId), eq(memberships.userId, userId)));
  await audit(session.orgId, { type: 'user', userId: session.userId }, 'member.role_changed', { type: 'user', id: userId, summary: `${member.role} → ${role}` });
}

export async function removeMember(session: Session, userId: string) {
  if (userId === session.userId) throw forbidden('You cannot remove yourself. Ask another owner or admin.');
  const [member] = await getDb()
    .select()
    .from(memberships)
    .where(and(eq(memberships.orgId, session.orgId), eq(memberships.userId, userId)))
    .limit(1);
  if (!member) throw notFound('Member not found');
  assertMayAssign(session.role, member.role, null);
  if (member.role === 'owner' && (await ownerCount(session.orgId)) <= 1) throw conflict('An organization needs at least one owner.');
  await getDb()
    .delete(memberships)
    .where(and(eq(memberships.orgId, session.orgId), eq(memberships.userId, userId)));
  await destroyUserSessionsForOrg(userId, session.orgId);
  await audit(session.orgId, { type: 'user', userId: session.userId }, 'member.removed', { type: 'user', id: userId, summary: member.role });
}

// ── Invitations ─────────────────────────────────────────────────────────────

const INVITE_DAYS = 7;

/**
 * Creates a one-time invitation link. No email is sent (no email provider is connected): the link is
 * returned once to the inviter, who shares it. Only a hash of the token is stored.
 */
export async function createInvitation(session: Session, input: { email: string; role: Role }) {
  assertMayAssign(session.role, null, input.role);
  const email = input.email.toLowerCase();
  const [already] = await getDb()
    .select({ userId: users.id })
    .from(memberships)
    .innerJoin(users, eq(users.id, memberships.userId))
    .where(and(eq(memberships.orgId, session.orgId), eq(users.email, email)))
    .limit(1);
  if (already) throw conflict('This person is already a member.');
  const token = randomBytes(32).toString('hex');
  const [invitation] = await getDb()
    .insert(invitations)
    .values({ orgId: session.orgId, email, role: input.role, tokenHash: sha256(token), invitedBy: session.userId, expiresAt: new Date(Date.now() + INVITE_DAYS * 86_400_000) })
    .returning();
  await audit(session.orgId, { type: 'user', userId: session.userId }, 'invitation.created', { type: 'invitation', id: invitation.id, summary: input.role });
  return { id: invitation.id, email, role: input.role, expiresAt: invitation.expiresAt, link: `${config.appUrl}/invite/${token}` };
}

export async function listInvitations(orgId: string) {
  return getDb()
    .select({ id: invitations.id, email: invitations.email, role: invitations.role, expiresAt: invitations.expiresAt, createdAt: invitations.createdAt })
    .from(invitations)
    .where(and(eq(invitations.orgId, orgId), isNull(invitations.acceptedAt), isNull(invitations.revokedAt), gt(invitations.expiresAt, new Date())))
    .orderBy(desc(invitations.createdAt));
}

export async function revokeInvitation(session: Session, invitationId: string) {
  const [row] = await getDb()
    .update(invitations)
    .set({ revokedAt: new Date() })
    .where(and(eq(invitations.orgId, session.orgId), eq(invitations.id, invitationId), isNull(invitations.acceptedAt)))
    .returning();
  if (!row) throw notFound('Invitation not found');
  await audit(session.orgId, { type: 'user', userId: session.userId }, 'invitation.revoked', { type: 'invitation', id: invitationId });
}

async function findValidInvitation(token: string) {
  if (!/^[a-f0-9]{64}$/.test(token)) throw notFound('This invitation link is not valid.');
  const [row] = await getDb()
    .select({ invitation: invitations, orgName: organizations.name })
    .from(invitations)
    .innerJoin(organizations, eq(organizations.id, invitations.orgId))
    .where(eq(invitations.tokenHash, sha256(token)))
    .limit(1);
  if (!row || row.invitation.revokedAt || row.invitation.acceptedAt || row.invitation.expiresAt < new Date()) {
    throw notFound('This invitation link is not valid any more. Ask for a new one.');
  }
  return row;
}

export async function describeInvitation(token: string) {
  const { invitation, orgName } = await findValidInvitation(token);
  const [existing] = await getDb().select({ id: users.id }).from(users).where(eq(users.email, invitation.email)).limit(1);
  return { organization: orgName, email: invitation.email, role: invitation.role, hasAccount: Boolean(existing) };
}

/**
 * Accepting joins the invited email only. A new person sets a name and password; an existing account
 * must prove ownership with its password. The role comes from the invitation, never from the request.
 */
export async function acceptInvitation(token: string, input: { name?: string; password: string }) {
  const { invitation } = await findValidInvitation(token);
  if (!isRole(invitation.role)) throw badRequest('This invitation has an invalid role.');
  const db = getDb();
  const [existing] = await db.select().from(users).where(eq(users.email, invitation.email)).limit(1);

  let userId: string;
  if (existing) {
    if (!(await verifyPassword(input.password, existing.passwordHash))) throw unauthorized('Incorrect password for this account');
    userId = existing.id;
  } else {
    if (!input.name?.trim()) throw badRequest('Your name is required');
    if (input.password.length < 10) throw badRequest('Use a password of at least 10 characters');
    userId = '';
  }
  const passwordHash = existing ? '' : await hashPassword(input.password);

  await db.transaction(async (tx) => {
    // Claim the invitation first so the same link cannot be used twice at the same moment.
    const [claimed] = await tx
      .update(invitations)
      .set({ acceptedAt: new Date() })
      .where(and(eq(invitations.id, invitation.id), isNull(invitations.acceptedAt), isNull(invitations.revokedAt)))
      .returning();
    if (!claimed) throw notFound('This invitation link is not valid any more. Ask for a new one.');
    if (!existing) {
      const [user] = await tx.insert(users).values({ email: invitation.email, name: input.name!.trim(), passwordHash }).returning();
      userId = user.id;
    }
    await tx.insert(memberships).values({ orgId: invitation.orgId, userId, role: invitation.role }).onConflictDoNothing();
    await audit(invitation.orgId, { type: 'user', userId }, 'invitation.accepted', { type: 'invitation', id: invitation.id, summary: invitation.role }, tx);
  });
  return createSession(userId, invitation.orgId);
}
