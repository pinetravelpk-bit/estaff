import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { can, type Permission } from '@/server/auth/rbac';
import { resolveSession, SESSION_COOKIE, type Session } from '@/server/auth/session';

export async function getPageSession(): Promise<Session | null> {
  const token = (await cookies()).get(SESSION_COOKIE)?.value ?? null;
  return resolveSession(token);
}

/** For dashboard pages: requires a signed-in member and, optionally, a permission. */
export async function requireSession(permission?: Permission): Promise<Session> {
  const session = await getPageSession();
  if (!session) redirect('/login');
  if (permission && !can(session.role, permission)) redirect('/app/no-access');
  return session;
}
