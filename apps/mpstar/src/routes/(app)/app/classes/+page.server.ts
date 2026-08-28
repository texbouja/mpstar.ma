import { assertAdmin, requireAdmin } from '$lib/server/guards';
import { fail } from '@sveltejs/kit';

import { authedApi } from '$lib/server/api';
import { error } from '@sveltejs/kit';
import { getAuthCookieHeader } from '$lib/server/session';

/**
 * Class management. Creating a class is an admin action, so the guard sits here
 * rather than in `hooks.server.ts`: the route group only proves *a* session, and
 * this page needs a specific role within it.
 */
export const load = async ({ locals, cookies }) => {
  requireAdmin(locals);

  const api = authedApi(getAuthCookieHeader(cookies), locals.organizationId!);
  const response = await api.cohort.$get({ query: { organizationId: locals.organizationId! } });

  if (!response.ok) {
    error(response.status, 'Impossible de charger les classes');
  }

  const payload = await response.json();
  if (!payload.success) {
    error(500, 'Impossible de charger les classes');
  }

  return { classes: payload.data };
};

export const actions = {
  create: async ({ request, locals, cookies }) => {
    assertAdmin(locals);

    const form = await request.formData();
    const name = String(form.get('name') ?? '').trim();
    const description = String(form.get('description') ?? '').trim();

    if (!name) {
      return fail(400, { name, missingName: true });
    }

    const api = authedApi(getAuthCookieHeader(cookies), locals.organizationId!);
    const response = await api.cohort.$post({
      json: { organizationId: locals.organizationId!, name, description: description || undefined }
    });

    if (!response.ok) {
      return fail(response.status, { name, failed: true });
    }

    return { created: true };
  }
};
