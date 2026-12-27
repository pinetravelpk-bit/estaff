import type { z } from 'zod';
import { can, type Permission } from '../auth/rbac';
import { readCookie, resolveSession, SESSION_COOKIE, type Session } from '../auth/session';
import { config } from '../config';
import { ApiError, badRequest, forbidden, unauthorized } from '../errors';

type Method = 'GET' | 'POST' | 'PATCH' | 'DELETE';

export type Ctx<B = unknown, S = Session> = {
  req: Request;
  url: URL;
  params: Record<string, string>;
  session: S;
  body: B;
  ip: string;
  /** Raw session token from the cookie (needed for logout). */
  token: string | null;
  setCookie: (cookie: string) => void;
};

type Handler<B, S> = (ctx: Ctx<B, S>) => Promise<unknown> | unknown;

type Route = {
  method: Method;
  pattern: RegExp;
  keys: string[];
  permission: Permission | null;
  isPublic: boolean;
  body?: z.ZodType;
  handler: Handler<any, any>;
};

const routes: Route[] = [];

function compile(path: string) {
  const keys: string[] = [];
  const source = path.replace(/:([a-zA-Z]+)/g, (_, key: string) => {
    keys.push(key);
    return '([^/]+)';
  });
  return { pattern: new RegExp(`^${source}$`), keys };
}

/** A route that needs no session (register, login, health, invitation lookup). */
export function publicRoute<Z extends z.ZodType = z.ZodUndefined>(
  method: Method,
  path: string,
  options: { body?: Z },
  handler: Handler<z.infer<Z>, Session | null>,
) {
  routes.push({ method, ...compile(path), permission: null, isPublic: true, body: options.body, handler });
}

/** A route that needs a session and (unless null) the given permission in the current organization. */
export function route<Z extends z.ZodType = z.ZodUndefined>(
  method: Method,
  path: string,
  options: { permission: Permission | null; body?: Z },
  handler: Handler<z.infer<Z>, Session>,
) {
  routes.push({ method, ...compile(path), permission: options.permission, isPublic: false, body: options.body, handler });
}

class Created {
  constructor(public value: unknown) {}
}
export const created = (value: unknown) => new Created(value);

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MAX_BODY_BYTES = 1024 * 1024;

function json(status: number, payload: unknown, cookies: string[] = []) {
  const headers = new Headers({ 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  for (const cookie of cookies) headers.append('Set-Cookie', cookie);
  return new Response(JSON.stringify(payload), { status, headers });
}

/**
 * CSRF defence for cookie-authenticated, state-changing requests: the browser-supplied Origin must be
 * this app. Requests without an Origin header (server-to-server, tests) carry no ambient browser cookies.
 */
function assertSameOrigin(req: Request) {
  if (req.headers.get('sec-fetch-site') === 'cross-site') throw forbidden('Cross-site request denied');
  const origin = req.headers.get('origin');
  if (!origin) return;
  let host: string;
  try {
    host = new URL(origin).host;
  } catch {
    throw forbidden('Invalid origin');
  }
  const allowed = new Set([new URL(config.appUrl).host, req.headers.get('host') ?? '']);
  if (!allowed.has(host)) throw forbidden('Cross-origin request denied');
}

async function readBody(req: Request, schema: z.ZodType | undefined) {
  if (!schema) return undefined;
  const text = await req.text();
  if (text.length > MAX_BODY_BYTES) throw new ApiError(413, 'too_large', 'Request body is too large');
  let raw: unknown;
  try {
    raw = text ? JSON.parse(text) : {};
  } catch {
    throw badRequest('Request body must be valid JSON');
  }
  const parsed = schema.safeParse(raw);
  if (!parsed.success) {
    const issues = parsed.error.issues.map((issue) => ({ field: issue.path.join('.'), message: issue.message }));
    const first = issues[0];
    throw badRequest(first ? `${first.field ? `${first.field}: ` : ''}${first.message}` : 'Invalid request', issues);
  }
  return parsed.data;
}

export function clientIp(req: Request): string {
  // Trust this header only behind a reverse proxy that sets it; see the deployment notes.
  return req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'local';
}

export const API_PREFIX = '/api/v1';

export async function handleApi(req: Request): Promise<Response> {
  const cookies: string[] = [];
  try {
    const url = new URL(req.url);
    const path = url.pathname.startsWith(API_PREFIX) ? url.pathname.slice(API_PREFIX.length) || '/' : url.pathname;
    const method = req.method.toUpperCase() as Method;

    let matched: { route: Route; params: Record<string, string> } | null = null;
    let pathExists = false;
    for (const candidate of routes) {
      const m = candidate.pattern.exec(path);
      if (!m) continue;
      pathExists = true;
      if (candidate.method !== method) continue;
      const params: Record<string, string> = {};
      candidate.keys.forEach((key, i) => (params[key] = decodeURIComponent(m[i + 1])));
      matched = { route: candidate, params };
      break;
    }
    if (!matched) {
      if (pathExists) throw new ApiError(405, 'method_not_allowed', 'Method not allowed');
      throw new ApiError(404, 'not_found', 'Endpoint not found');
    }

    if (method !== 'GET') assertSameOrigin(req);

    const token = readCookie(req.headers.get('cookie'), SESSION_COOKIE);
    const session = await resolveSession(token);
    const { route: r, params } = matched;
    if (!r.isPublic) {
      if (!session) throw unauthorized();
      if (r.permission && !can(session.role, r.permission)) throw forbidden();
    }
    // Identifiers are UUIDs; anything else cannot exist, so answer 404 instead of a database error.
    for (const [key, value] of Object.entries(params)) {
      if (key.toLowerCase().endsWith('id') && !UUID.test(value)) throw new ApiError(404, 'not_found', 'Record not found');
    }

    const body = await readBody(req, r.body);
    const result = await r.handler({
      req,
      url,
      params,
      session,
      body,
      ip: clientIp(req),
      token,
      setCookie: (cookie) => cookies.push(cookie),
    });

    if (result instanceof Response) {
      for (const cookie of cookies) result.headers.append('Set-Cookie', cookie);
      return result;
    }
    if (result instanceof Created) return json(201, { data: result.value }, cookies);
    return json(200, { data: result ?? null }, cookies);
  } catch (error) {
    if (error instanceof ApiError) {
      return json(error.status, { error: { code: error.code, message: error.message, details: error.details } }, cookies);
    }
    console.error('[api] unhandled error', error);
    return json(500, { error: { code: 'internal', message: 'Something went wrong on our side. Please try again.' } });
  }
}
