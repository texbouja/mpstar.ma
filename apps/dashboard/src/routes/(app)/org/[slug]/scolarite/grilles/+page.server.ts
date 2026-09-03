import type { ListGridsSuccess, ListSubjectsSuccess } from '$features/assessment/utils/types';
import { classroomio, getApiHeaders } from '$lib/utils/services/api';
import { safeServerApi } from '$lib/utils/services/api/server';
import { redirect } from '@sveltejs/kit';

export const load = async ({ parent, cookies, params }) => {
  const { orgId } = await parent();

  if (!orgId) {
    return { initialGrids: [], subjects: [], orgSlug: params.slug };
  }

  const headers = getApiHeaders(cookies, orgId);

  const [gridsResult, subjectsResult] = await Promise.all([
    safeServerApi<ListGridsSuccess>(() => classroomio.assessment.grids.$get(undefined, headers)),
    safeServerApi<ListSubjectsSuccess>(() => classroomio.assessment.subjects.$get(undefined, headers))
  ]);

  // The section is capability-gated (ADMIN, STAFF, TUTOR). Anyone else who
  // guesses the URL is sent back to the org home rather than shown an error.
  if (!gridsResult.ok && (gridsResult.status === 401 || gridsResult.status === 403)) {
    throw redirect(302, `/org/${params.slug}`);
  }

  return {
    initialGrids: gridsResult.ok ? gridsResult.body.data : [],
    subjects: subjectsResult.ok ? subjectsResult.body.data : [],
    orgSlug: params.slug
  };
};
