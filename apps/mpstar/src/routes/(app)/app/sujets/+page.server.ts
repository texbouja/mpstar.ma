import { fail } from '@sveltejs/kit';

import { authedApi, getApiBaseUrl } from '$lib/server/api';
import { getAuthCookieHeader } from '$lib/server/session';
import { assertTeacher, requireTeacher } from '$lib/server/guards';

/**
 * Ingest screen for azprose archives.
 *
 * Everything the operator needs to act on comes back from one call: which
 * figures were stored, which were refused and why, and which formulas MathJax
 * could not typeset. An import that half-worked is the normal case for a large
 * library, so the result has to say precisely what happened rather than just
 * succeed or fail.
 */
export const load = async ({ locals, cookies }) => {
  requireTeacher(locals);

  const api = authedApi(getAuthCookieHeader(cookies), locals.organizationId!);
  const response = await api['exam-paper'].$get({ query: { page: '1', limit: '50' } });

  if (!response.ok) return { papers: [], total: 0 };

  const payload = await response.json();

  if (!payload.success) return { papers: [], total: 0 };

  return { papers: payload.data.items, total: payload.data.pagination.total };
};

export const actions = {
  import: async ({ request, locals, cookies }) => {
    assertTeacher(locals);

    const form = await request.formData();
    const archive = form.get('archive');

    if (!(archive instanceof File) || archive.size === 0) {
      return fail(400, { importError: 'missing' });
    }

    // The RPC client cannot express multipart, so this one call is made by hand
    // against the same origin and cookie the typed client uses.
    const body = new FormData();
    body.append('archive', archive, archive.name);

    const response = await fetch(`${getApiBaseUrl()}/exam-paper/import/archive`, {
      method: 'POST',
      headers: {
        cookie: getAuthCookieHeader(cookies),
        'cio-org-id': locals.organizationId!
      },
      body
    });

    const payload = await response.json();

    if (!response.ok || !payload.success) {
      return fail(response.status === 200 ? 400 : response.status, {
        importError: 'failed',
        importDetail: typeof payload?.error === 'string' ? payload.error : null
      });
    }

    return {
      imported: {
        title: payload.data.paper.title,
        slug: payload.data.paper.slug,
        created: payload.data.created,
        images: payload.data.images.length,
        skipped: payload.data.skipped,
        mathErrors: payload.data.mathErrors
      }
    };
  }
};
