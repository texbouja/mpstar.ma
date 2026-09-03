import type { ListClassesData, ListClassesSuccess } from '$features/cohort/utils/types';
import { classroomio, getApiHeaders } from '$lib/utils/services/api';
import { safeServerApi } from '$lib/utils/services/api/server';
import { redirect } from '@sveltejs/kit';

export const load = async ({ parent, cookies, params }) => {
  const { orgId } = await parent();

  if (!orgId) {
    return { initialClasses: [] as ListClassesData, orgSlug: params.slug };
  }

  const headers = getApiHeaders(cookies, orgId);
  const result = await safeServerApi<ListClassesSuccess>(() => classroomio.cohort.classes.$get(undefined, headers));

  // The screen is capability-gated (ADMIN, STAFF). Anyone else who guesses the
  // URL is sent back to the org home rather than shown an error.
  if (!result.ok && (result.status === 401 || result.status === 403)) {
    throw redirect(302, `/org/${params.slug}`);
  }

  return {
    initialClasses: result.ok ? result.body.data : ([] as ListClassesData),
    orgSlug: params.slug
  };
};
