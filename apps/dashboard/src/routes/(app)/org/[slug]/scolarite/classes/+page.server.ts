import type { ListClassesData, ListClassesSuccess } from '$features/cohort/utils/types';
import type { ListSubjectsSuccess, SubjectItem } from '$features/assessment/utils/types';
import { classroomio, getApiHeaders } from '$lib/utils/services/api';
import { safeServerApi } from '$lib/utils/services/api/server';
import { redirect } from '@sveltejs/kit';

export const load = async ({ parent, cookies, params }) => {
  const { orgId } = await parent();

  if (!orgId) {
    return { initialClasses: [] as ListClassesData, subjects: [] as SubjectItem[], orgSlug: params.slug };
  }

  const headers = getApiHeaders(cookies, orgId);

  // The subjects travel with the classes: staffing a class names a subject, and
  // a second round trip on open would show an empty picker on a slow link.
  const [result, subjectsResult] = await Promise.all([
    safeServerApi<ListClassesSuccess>(() => classroomio.cohort.classes.$get(undefined, headers)),
    safeServerApi<ListSubjectsSuccess>(() => classroomio.assessment.subjects.$get(undefined, headers))
  ]);

  // The screen is capability-gated (ADMIN, STAFF). Anyone else who guesses the
  // URL is sent back to the org home rather than shown an error.
  if (!result.ok && (result.status === 401 || result.status === 403)) {
    throw redirect(302, `/org/${params.slug}`);
  }

  return {
    initialClasses: result.ok ? result.body.data : ([] as ListClassesData),
    subjects: subjectsResult.ok ? subjectsResult.body.data : ([] as SubjectItem[]),
    orgSlug: params.slug
  };
};
