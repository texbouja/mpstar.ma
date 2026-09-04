import type {
  AssessmentMessage,
  AssessmentRosterSuccess,
  ListAssessmentMessagesSuccess,
  ListAssessmentResultsSuccess,
  ListAssessmentsSuccess
} from '$features/assessment/utils/types';
import { classroomio, getApiHeaders } from '$lib/utils/services/api';
import { safeServerApi } from '$lib/utils/services/api/server';
import { error, redirect } from '@sveltejs/kit';

export const load = async ({ parent, cookies, params }) => {
  const { orgId } = await parent();

  if (!orgId) {
    throw redirect(302, `/org/${params.slug}`);
  }

  const headers = getApiHeaders(cookies, orgId);

  const [listResult, resultsResult, rosterResult, messagesResult] = await Promise.all([
    safeServerApi<ListAssessmentsSuccess>(() => classroomio.assessment.$get(undefined, headers)),
    safeServerApi<ListAssessmentResultsSuccess>(() =>
      classroomio.assessment[':assessmentId'].results.$get({ param: { assessmentId: params.assessmentId } }, headers)
    ),
    safeServerApi<AssessmentRosterSuccess>(() =>
      classroomio.assessment[':assessmentId'].roster.$get({ param: { assessmentId: params.assessmentId } }, headers)
    ),
    safeServerApi<ListAssessmentMessagesSuccess>(() =>
      classroomio.assessment[':assessmentId'].messages.$get({ param: { assessmentId: params.assessmentId } }, headers)
    )
  ]);

  if (!listResult.ok || !resultsResult.ok) {
    if ([listResult, resultsResult].some((r) => !r.ok && (r.status === 401 || r.status === 403))) {
      throw redirect(302, `/org/${params.slug}`);
    }

    throw error(404, 'Assessment not found');
  }

  const assessment = listResult.body.data.find((item) => item.id === params.assessmentId);

  if (!assessment) {
    throw error(404, 'Assessment not found');
  }

  return {
    assessment,
    initialResults: resultsResult.body.data,
    // Empty when the paper targets no class: the grid then falls back to
    // whoever already has a mark, as it always did.
    cohortStudents: rosterResult.ok ? rosterResult.body.data : [],
    initialMessages: messagesResult.ok ? messagesResult.body.data : ([] as AssessmentMessage[]),
    orgSlug: params.slug,
    // The breadcrumb resolver reads this for the dynamic segment.
    breadcrumb: assessment.title
  };
};
