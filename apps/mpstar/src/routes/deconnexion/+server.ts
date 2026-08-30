import { clearAuthCookies, getAuthCookieHeader } from '$lib/server/session';

import { getApiBaseUrl } from '$lib/server/api';
import { redirect } from '@sveltejs/kit';

/**
 * Sign-out, as a POST so a prefetch or a crawler can never end a session.
 *
 * Better Auth is told first — it revokes the session row — and the local cookies
 * are dropped whatever it answers: if the API is unreachable, the visitor must
 * still end up signed out of this origin rather than stuck with a cookie no
 * page can use.
 */
export const POST = async ({ cookies, fetch }) => {
  const cookieHeader = getAuthCookieHeader(cookies);

  if (cookieHeader) {
    try {
      await fetch(`${getApiBaseUrl()}/api/auth/sign-out`, {
        method: 'POST',
        headers: { cookie: cookieHeader, 'content-type': 'application/json' },
        body: '{}'
      });
    } catch (error) {
      console.error('sign-out request failed:', error);
    }
  }

  clearAuthCookies(cookies);
  redirect(303, '/');
};
