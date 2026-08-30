import type { Cookies } from '@sveltejs/kit';

import { ROLE } from '@cio/utils/constants';
import { getApiBaseUrl } from '$lib/server/api';

/**
 * Session resolution for MPStar.
 *
 * Better Auth owns the session; the API is the only thing that can verify it. So
 * rather than duplicating that logic, the request's auth cookies are forwarded to
 * Better Auth's own `GET /api/auth/get-session`.
 *
 * Not the Hono app's `/session` route: that one answers 401 here, and only
 * `get-session` runs the `customSession` plugin that injects `orgRoles` — the
 * organization-to-role map every role decision reads, with no extra query.
 */

/**
 * Better Auth is configured with `cookiePrefix: 'classroomio'` — an internal
 * name, kept deliberately.
 *
 * It prefixes that again with `__Secure-` whenever its own base URL is https,
 * which production always is, so the names that actually arrive here are
 * `__Secure-classroomio.session_token` and `__Secure-classroomio.session_data`.
 * Matching the bare prefix alone forwarded nothing over https: sign-in appeared
 * to succeed, the cookies were set, and every page behind a session then
 * bounced back to sign-in holding a session that was perfectly valid.
 */
const AUTH_COOKIE_PREFIX = 'classroomio';
const AUTH_COOKIE_HOST_PREFIXES = ['', '__Secure-', '__Host-'];

function isAuthCookie(name: string): boolean {
  return AUTH_COOKIE_HOST_PREFIXES.some((hostPrefix) => name.startsWith(`${hostPrefix}${AUTH_COOKIE_PREFIX}`));
}

export interface ResolvedSession {
  user: App.Locals['user'];
  session: App.Locals['session'];
  orgRoles: Record<string, number>;
  organizationId: string | null;
  roleId: number | null;
}

const ANONYMOUS: ResolvedSession = {
  user: null,
  session: null,
  orgRoles: {},
  organizationId: null,
  roleId: null
};

export function getAuthCookieHeader(cookies: Cookies): string {
  return cookies
    .getAll()
    .filter((cookie) => isAuthCookie(cookie.name))
    .map((cookie) => `${cookie.name}=${cookie.value}`)
    .join('; ');
}

/**
 * Picks the organization the user acts in.
 *
 * Single-organization by design, so there is exactly one entry in practice. When
 * several exist — a leftover from a multi-tenant database — the most privileged
 * membership wins, so an admin is never silently downgraded to student.
 */
function pickOrganization(orgRoles: Record<string, number>): { organizationId: string | null; roleId: number | null } {
  const entries = Object.entries(orgRoles);
  if (entries.length === 0) return { organizationId: null, roleId: null };

  const rank = (roleId: number) => (roleId === ROLE.ADMIN ? 0 : roleId === ROLE.TUTOR ? 1 : 2);
  const [organizationId, roleId] = entries.sort(([, a], [, b]) => rank(a) - rank(b))[0];

  return { organizationId, roleId };
}

export async function resolveSession(cookies: Cookies, fetchFn: typeof fetch): Promise<ResolvedSession> {
  const cookieHeader = getAuthCookieHeader(cookies);
  if (!cookieHeader) return ANONYMOUS;

  try {
    const response = await fetchFn(`${getApiBaseUrl()}/api/auth/get-session`, {
      headers: { cookie: cookieHeader }
    });

    // 401 is the ordinary "not signed in" answer, not a failure worth logging.
    if (!response.ok) return ANONYMOUS;

    // Better Auth answers 200 with a literal `null` body for an unknown session.
    const payload = (await response.json()) as null | {
      user?: App.Locals['user'];
      session?: App.Locals['session'];
      orgRoles?: Record<string, number>;
    };

    if (!payload?.user) return ANONYMOUS;

    const orgRoles = payload.orgRoles ?? {};

    return {
      user: payload.user,
      session: payload.session ?? null,
      orgRoles,
      ...pickOrganization(orgRoles)
    };
  } catch (error) {
    console.error('resolveSession failed:', error);

    return ANONYMOUS;
  }
}

/**
 * Drops every auth cookie this origin holds.
 *
 * Better Auth's sign-out clears them on the API's own host; the session cookie
 * that matters here was replayed onto this one at sign-in, so it has to be
 * removed here too or the next request still looks signed in.
 */
export function clearAuthCookies(cookies: Cookies): void {
  for (const cookie of cookies.getAll()) {
    if (!isAuthCookie(cookie.name)) continue;

    cookies.delete(cookie.name, { path: '/' });
  }
}
