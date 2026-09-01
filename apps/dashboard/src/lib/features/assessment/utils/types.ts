import { classroomio, type InferResponseType } from '$lib/utils/services/api';

/**
 * The grading ledger ("registre de notation"). Request types are inferred from
 * the RPC client, response types from `InferResponseType` then narrowed to the
 * success arm — never imported from `@cio/db/queries`.
 */

export type ListAssessmentsRequest = typeof classroomio.assessment.$get;
export type ListAssessmentsSuccess = Extract<InferResponseType<ListAssessmentsRequest>, { success: true }>;
export type AssessmentListItem = ListAssessmentsSuccess['data'][number];

export type CreateAssessmentRequest = typeof classroomio.assessment.$post;
export type UpdateAssessmentRequest = (typeof classroomio.assessment)[':assessmentId']['$put'];

export type ListAssessmentResultsRequest = (typeof classroomio.assessment)[':assessmentId']['results']['$get'];
export type ListAssessmentResultsSuccess = Extract<InferResponseType<ListAssessmentResultsRequest>, { success: true }>;
export type AssessmentResultItem = ListAssessmentResultsSuccess['data'][number];

export type ReportAssessmentResultsRequest = (typeof classroomio.assessment)[':assessmentId']['results']['$post'];

/**
 * The failure shapes the assessment routes can answer with. They differ in
 * whether they name a field or only carry a message, so the one handler that
 * reports them accepts the union rather than the narrowest arm.
 */
export interface AssessmentMutationFailure {
  success: false;
  error?: string;
  code?: string;
  field?: string;
  message?: string;
}
