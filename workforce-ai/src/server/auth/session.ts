import { createHash, randomBytes } from 'node:crypto';
import { and, eq, gt } from 'drizzle-orm';
import { config } from '../config';
import { getDb, schema } from '../db/client';
import type { Role } from './rbac';

export const SESSION_COOKIE = 'wf_session';
const SESSION_DAYS = 7;

export type Session = {
  tokenHash: string;
  userId: string;
  orgId: string;
  email: string;
  userName: string;
  orgName: string;
  plan: string;
  timezone: string;
  role: Role;
};

export const sha256 = (value: string) => createHash('sha256').update(value).digest('hex');

export async function createSession(userId: string, orgId: string): Promise<string> {
  const token = randomBytes(32).toString('hex');
  await getDb()
    .insert(schema.sessions)
    .values({ tokenHash: sha256(token), userId, orgId, expiresAt: new Date(Date.now() + SESSION_DAYS * 86_400_000) });
  return token;
}

export function sessionCookie(token: string | null): string {
  const secure = config.cookieSecure ? '; Secure' : '';
  if (!token) return `${SESSION_COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${secure}`;
  return `${SESSION_COOKIE}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${SESSION_DAYS * 86_400}${secure}`;
}

export function readCookie(header: string | null, name: string): string | null {
  if (!header) return null;
  for (const part of header.split(';')) {
    const [key, ...rest] = part.trim().split('=');
    if (key === name) return rest.join('=') || null;
  }
  return null;
}

/**
 * Resolves the session and re-reads the membership on every request, so a removed member or a
 * changed role takes effect immediately rather than when the cookie expires.
 */
export async function resolveSession(token: string | null): Promise<Session | null> {
  if (!token || !/^[a-f0-9]{64}$/.test(token)) return null;
  const { sessions, users, organizations, memberships } = schema;
  const tokenHash = sha256(token);
  const [row] = await getDb()
    .select({
      userId: sessions.userId,
      orgId: sessions.orgId,
      email: users.email,
      userName: users.name,
      orgName: organizations.name,
      plan: organizations.plan,
      timezone: organizations.timezone,
      role: memberships.role,
    })
    .from(sessions)
    .innerJoin(users, eq(users.id, sessions.userId))
    .innerJoin(organizations, eq(organizations.id, sessions.orgId))
    .innerJoin(memberships, and(eq(memberships.orgId, sessions.orgId), eq(memberships.userId, sessions.userId)))
    .where(and(eq(sessions.tokenHash, tokenHash), gt(sessions.expiresAt, new Date())))
    .limit(1);
  return row ? { ...row, role: row.role as Role, tokenHash } : null;
}

export async function destroySession(token: string | null) {
  if (!token) return;
  await getDb().delete(schema.sessions).where(eq(schema.sessions.tokenHash, sha256(token)));
}

export async function destroyUserSessionsForOrg(userId: string, orgId: string) {
  await getDb()
    .delete(schema.sessions)
    .where(and(eq(schema.sessions.userId, userId), eq(schema.sessions.orgId, orgId)));
}
