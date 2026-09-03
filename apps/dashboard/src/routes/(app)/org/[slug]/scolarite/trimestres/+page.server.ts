import type { ListAcademicTermsSuccess } from '$features/assessment/utils/types';
import { classroomio, getApiHeaders } from '$lib/utils/services/api';
import { safeServerApi } from '$lib/utils/services/api/server';
import { redirect } from '@sveltejs/kit';

const EMPTY_TERMS = { terms: [], currentTermId: null };

export const load = async ({ parent, cookies, params }) => {
  const { orgId } = await parent();

  if (!orgId) {
    return { initialTerms: EMPTY_TERMS, orgSlug: params.slug };
  }

  const result = await safeServerApi<ListAcademicTermsSuccess>(() =>
    classroomio.assessment.terms.$get(undefined, getApiHeaders(cookies, orgId))
  );

  // The section is capability-gated (ADMIN, STAFF, TUTOR). Anyone else who
  // guesses the URL is sent back to the org home rather than shown an error.
  if (!result.ok && (result.status === 401 || result.status === 403)) {
    throw redirect(302, `/org/${params.slug}`);
  }

  return {
    initialTerms: result.ok ? result.body.data : EMPTY_TERMS,
    orgSlug: params.slug
  };
};
