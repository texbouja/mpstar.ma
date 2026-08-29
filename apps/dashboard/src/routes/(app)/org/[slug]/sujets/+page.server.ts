import type { ListExamPapersSuccess } from '$features/exam-paper/utils/types';
import { classroomio, getApiHeaders } from '$lib/utils/services/api';
import { safeServerApi } from '$lib/utils/services/api/server';
import { redirect } from '@sveltejs/kit';

const EMPTY_LIST = {
  items: [],
  facets: { matiere: [], filiere: [], concours: [], annee: [] },
  pagination: { page: 1, limit: 24, total: 0, totalPages: 0 }
};

export const load = async ({ parent, cookies, params }) => {
  const { orgId } = await parent();

  if (!orgId) {
    return { initialList: EMPTY_LIST, orgSlug: params.slug };
  }

  const result = await safeServerApi<ListExamPapersSuccess>(() =>
    classroomio['exam-paper'].$get({ query: {} }, getApiHeaders(cookies, orgId))
  );

  // The whole surface is restricted to org team members, so a student who
  // guesses the URL is sent back to the org home rather than shown an error.
  if (!result.ok && (result.status === 401 || result.status === 403)) {
    throw redirect(302, `/org/${params.slug}`);
  }

  return {
    initialList: result.ok ? result.body.data : EMPTY_LIST,
    orgSlug: params.slug
  };
};
