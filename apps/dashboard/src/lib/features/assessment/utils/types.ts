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

export type AssessmentLedgerRequest = typeof classroomio.assessment.ledger.$get;
export type AssessmentLedgerSuccess = Extract<InferResponseType<AssessmentLedgerRequest>, { success: true }>;
export type AssessmentLedger = AssessmentLedgerSuccess['data'];

/** One student's row in the averages view: a name and a weighted mean over 20, or null when nothing has been reported for them yet. */
export interface StudentAverage {
  profileId: string;
  studentName: string;
  weightedAverage: number | null;
  reportedCount: number;
}

/** One editable line in the report grid. `valueText` stays a string while typing; it becomes a number or `null` only on save. */
export interface ReportGridRow {
  profileId: string;
  studentName: string;
  valueText: string;
  comment: string;
}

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
