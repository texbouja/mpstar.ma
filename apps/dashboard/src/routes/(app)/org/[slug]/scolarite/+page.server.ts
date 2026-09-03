import type { ListAssessmentsSuccess, ListSubjectsSuccess } from '$features/assessment/utils/types';
import { classroomio, getApiHeaders, type InferResponseType } from '$lib/utils/services/api';
import { safeServerApi } from '$lib/utils/services/api/server';
import { redirect } from '@sveltejs/kit';

type ListCohortsRequest = typeof classroomio.cohort.$get;
type ListCohortsSuccess = Extract<InferResponseType<ListCohortsRequest>, { success: true }>;

export const load = async ({ parent, cookies, params }) => {
  const { orgId } = await parent();

  if (!orgId) {
    return { initialAssessments: [], subjects: [], cohorts: [], orgSlug: params.slug };
  }

  const headers = getApiHeaders(cookies, orgId);

  // The three lists the form needs, in parallel: the papers, the subjects one
  // belongs to, and the classes that sat it.
  const [assessmentsResult, subjectsResult, cohortsResult] = await Promise.all([
    safeServerApi<ListAssessmentsSuccess>(() => classroomio.assessment.$get(undefined, headers)),
    safeServerApi<ListSubjectsSuccess>(() => classroomio.assessment.subjects.$get(undefined, headers)),
    safeServerApi<ListCohortsSuccess>(() => classroomio.cohort.$get({ query: { organizationId: orgId } }, headers))
  ]);

  // The section is capability-gated (ADMIN, STAFF, TUTOR). Anyone else who
  // guesses the URL is sent back to the org home rather than shown an error.
  if (!assessmentsResult.ok && (assessmentsResult.status === 401 || assessmentsResult.status === 403)) {
    throw redirect(302, `/org/${params.slug}`);
  }

  return {
    initialAssessments: assessmentsResult.ok ? assessmentsResult.body.data : [],
    subjects: subjectsResult.ok ? subjectsResult.body.data : [],
    cohorts: cohortsResult.ok ? cohortsResult.body.data : [],
    orgSlug: params.slug
  };
};
