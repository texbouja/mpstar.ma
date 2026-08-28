import type { Handle } from '@sveltejs/kit';

import { redirect } from '@sveltejs/kit';
import { resolveSession } from '$lib/server/session';

/**
 * Resolves the session once per request and guards the authenticated area.
 *
 * The route group decides the policy, so a new page inherits the right rule from
 * where it sits rather than from a list kept in sync by hand:
 *   `(public)` — open to anyone
 *   `(auth)`   — sign-in; a signed-in visitor is sent to the app
 *   `(app)`    — requires a session and an organization membership
 */
const APP_ROOT = '/app';
const LOGIN = '/connexion';

export const handle: Handle = async ({ event, resolve }) => {
  const resolved = await resolveSession(event.cookies, event.fetch);

  event.locals.user = resolved.user;
  event.locals.session = resolved.session;
  event.locals.orgRoles = resolved.orgRoles;
  event.locals.organizationId = resolved.organizationId;
  event.locals.roleId = resolved.roleId;

  const { pathname } = event.url;

  if (pathname.startsWith(APP_ROOT)) {
    if (!resolved.user) {
      redirect(303, `${LOGIN}?redirect=${encodeURIComponent(pathname + event.url.search)}`);
    }

    // Signed in but attached to no organization: the account exists without a
    // membership, so the app has nothing to show. Better an explicit page than
    // an empty shell.
    if (!resolved.organizationId) {
      redirect(303, '/sans-organisation');
    }
  }

  if (pathname.startsWith(LOGIN) && resolved.user) {
    redirect(303, APP_ROOT);
  }

  return resolve(event);
};
