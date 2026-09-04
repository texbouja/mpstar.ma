import { classroomio, type InferResponseType } from '$lib/utils/services/api';
import type { TAssessmentKind } from '@cio/utils/validation/assessment';

/**
 * The grading ledger ("registre de notation"). Request types are inferred from
 * the RPC client, response types from `InferResponseType` then narrowed to the
 * success arm — never imported from `@cio/db/queries`.
 */

export type ListAssessmentsRequest = typeof classroomio.assessment.$get;
export type ListAssessmentsSuccess = Extract<InferResponseType<ListAssessmentsRequest>, { success: true }>;
export type AssessmentListItem = ListAssessmentsSuccess['data'][number];

/**
 * The classes the ledger may be drawn on — every class of the organization for
 * the scolarité, his own for a teacher. Every class filter reads this rather
 * than the org-wide cohort list.
 */
export type ListLedgerClassesRequest = typeof classroomio.assessment.classes.$get;
export type ListLedgerClassesSuccess = Extract<InferResponseType<ListLedgerClassesRequest>, { success: true }>;
export type LedgerClass = ListLedgerClassesSuccess['data'][number];

export type CreateAssessmentRequest = typeof classroomio.assessment.$post;
export type UpdateAssessmentRequest = (typeof classroomio.assessment)[':assessmentId']['$put'];
export type DeleteAssessmentRequest = (typeof classroomio.assessment)[':assessmentId']['$delete'];

export type ListAssessmentMessagesRequest = (typeof classroomio.assessment)[':assessmentId']['messages']['$get'];
export type ListAssessmentMessagesSuccess = Extract<
  InferResponseType<ListAssessmentMessagesRequest>,
  { success: true }
>;
/** One message on a paper: who wrote it, when, and what he typed. */
export type AssessmentMessage = ListAssessmentMessagesSuccess['data'][number];

export type PostAssessmentMessageRequest = (typeof classroomio.assessment)[':assessmentId']['messages']['$post'];
export type DeleteAssessmentMessageRequest =
  (typeof classroomio.assessment)[':assessmentId']['messages'][':messageId']['$delete'];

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

/**
 * What a numeric input hands back.
 *
 * A field seeded with `''` does **not** stay a string: `<input type="number">`
 * bound with `bind:value` writes a *number* into it as soon as it is typed in,
 * and `null` once the box is cleared. Declaring that here is what stops the
 * next `.trim()` on such a field from throwing at the first keystroke — read
 * them through `numericFieldText`.
 */
export type NumericFieldValue = string | number | null;

/** One editable line in the report grid. The mark stays text until save, when it becomes a number or `null`. */
export interface ReportGridRow {
  profileId: string;
  studentName: string;
  valueText: NumericFieldValue;
  comment: string;
}

/** The assessment form, as the modal holds it: everything text until it is sent. */
export interface AssessmentDraft {
  kind: TAssessmentKind;
  title: string;
  heldOn: string;
  coefficient: NumericFieldValue;
  scheme: '1' | '2';
  isAnonymous: boolean;
  subjectId: string;
  pointsTotal: NumericFieldValue;
  harmonizedMin: NumericFieldValue;
  harmonizedMax: NumericFieldValue;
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

/**
 * Academic terms — the periods a bulletin is drawn on. The list route answers
 * with the terms *and* the current one, because the fact "which period contains
 * today" is computed once by the service and never re-derived per page.
 */
export type ListAcademicTermsRequest = typeof classroomio.assessment.terms.$get;
export type ListAcademicTermsSuccess = Extract<InferResponseType<ListAcademicTermsRequest>, { success: true }>;
export type AcademicTermList = ListAcademicTermsSuccess['data'];
export type AcademicTermItem = AcademicTermList['terms'][number];

export type CreateAcademicTermRequest = typeof classroomio.assessment.terms.$post;
export type UpdateAcademicTermRequest = (typeof classroomio.assessment.terms)[':termId']['$put'];
export type DeleteAcademicTermRequest = (typeof classroomio.assessment.terms)[':termId']['$delete'];

/** One editable line of the terms table. Dates stay strings — they are `YYYY-MM-DD` end to end. */
export interface AcademicTermDraft {
  name: string;
  startsOn: string;
  endsOn: string;
}

/** The subjects the organization teaches — reference data the scolarité keeps. */
export type ListSubjectsRequest = typeof classroomio.assessment.subjects.$get;
export type ListSubjectsSuccess = Extract<InferResponseType<ListSubjectsRequest>, { success: true }>;
export type SubjectItem = ListSubjectsSuccess['data'][number];

export type CreateSubjectRequest = typeof classroomio.assessment.subjects.$post;
export type UpdateSubjectRequest = (typeof classroomio.assessment.subjects)[':subjectId']['$put'];
export type DeleteSubjectRequest = (typeof classroomio.assessment.subjects)[':subjectId']['$delete'];
export type ReorderSubjectsRequest = typeof classroomio.assessment.subjects.reorder.$post;

/** One editable line of the subjects table. */
export interface SubjectDraft {
  name: string;
  shortName: string;
}

/** The coefficient grids — aggregation parameters, none of them authoritative. */
export type ListGridsRequest = typeof classroomio.assessment.grids.$get;
export type ListGridsSuccess = Extract<InferResponseType<ListGridsRequest>, { success: true }>;
export type CoefficientGridItem = ListGridsSuccess['data'][number];

export type CreateGridRequest = typeof classroomio.assessment.grids.$post;
export type UpdateGridRequest = (typeof classroomio.assessment.grids)[':gridId']['$put'];
export type DuplicateGridRequest = (typeof classroomio.assessment.grids)[':gridId']['duplicate']['$post'];
export type SetGridEntriesRequest = (typeof classroomio.assessment.grids)[':gridId']['entries']['$put'];
export type DeleteGridRequest = (typeof classroomio.assessment.grids)[':gridId']['$delete'];

/** The three readings of the ledger, bounded by a term and possibly a class. */
export type BulletinRequest = typeof classroomio.assessment.bulletin.$get;
export type BulletinSuccess = Extract<InferResponseType<BulletinRequest>, { success: true }>;
export type Bulletin = BulletinSuccess['data'];
export type BulletinAssessmentReading = Bulletin['perAssessment'][number];
export type BulletinSubjectReading = Bulletin['perSubject'][number];

/** The students of the classes a paper targets — what the report grid opens on. */
export type AssessmentRosterRequest = (typeof classroomio.assessment)[':assessmentId']['roster']['$get'];
export type AssessmentRosterSuccess = Extract<InferResponseType<AssessmentRosterRequest>, { success: true }>;
