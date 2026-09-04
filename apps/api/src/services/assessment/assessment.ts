import type { TCreateAssessment, TReportResults, TUpdateAssessment } from '@cio/utils/validation/assessment';
import {
  type AssessmentCohortRow,
  type AssessmentResultWithStudent,
  createAssessment,
  deleteAssessment,
  getAssessmentInOrg,
  listAssessmentsByOrg,
  listCohortsForAssessments,
  listOrgResultsWithStudent,
  listResultsByAssessmentWithStudent,
  listStudentsInCohorts,
  listSubjects,
  setAssessmentCohorts,
  updateAssessment,
  upsertResults
} from '@cio/db/queries/assessment';
import { getCohortsByOrg } from '@cio/db/queries/cohort';
import type { TAssessment, TAssessmentResult, TNewAssessmentResult } from '@cio/db/types';

import { AppError, ErrorCodes } from '@api/utils/errors';
import { type LedgerViewer, isAssessmentVisible, visibleCohortIdsForViewer } from './scope';

/**
 * The grading ledger service. Composes the assessment query layer, applies the
 * scolarité rules, and raises AppError. No direct DB access, and nothing here
 * touches the exercise gradebook or `submission` (prd/scolarite/README.md
 * § Invariants).
 */

/**
 * An assessment of another organization is a 404, never a 403: a caller must not
 * learn that the row exists.
 */
async function requireAssessmentInOrg(assessmentId: string, organizationId: string): Promise<TAssessment> {
  const found = await getAssessmentInOrg(assessmentId, organizationId);
  if (!found) {
    throw new AppError('Assessment not found', ErrorCodes.ASSESSMENT_NOT_FOUND, 404);
  }

  return found;
}

/**
 * The same 404 as above, one step further: a paper outside the reader's portée
 * does not exist for him either. A TUTOR asking for the roster of a class he
 * does not hold is told the paper is not there, never that he lacks a right.
 */
async function requireVisibleAssessment(
  assessmentId: string,
  organizationId: string,
  viewer: LedgerViewer
): Promise<TAssessment> {
  const assessment = await requireAssessmentInOrg(assessmentId, organizationId);
  const visibleCohortIds = await visibleCohortIdsForViewer(viewer, organizationId);

  if (visibleCohortIds !== null) {
    const cohorts = await listCohortsForAssessments([assessmentId]);
    const cohortIds = (cohorts.get(assessmentId) ?? []).map((cohort) => cohort.cohortId);

    if (!isAssessmentVisible(cohortIds, visibleCohortIds)) {
      throw new AppError('Assessment not found', ErrorCodes.ASSESSMENT_NOT_FOUND, 404);
    }
  }

  return assessment;
}

export async function createAssessmentService(
  organizationId: string,
  profileId: string,
  data: TCreateAssessment
): Promise<TAssessment> {
  await assertSubjectInOrg(organizationId, data.subjectId);
  await assertCohortsInOrg(organizationId, data.cohortIds);

  const created = await createAssessment({
    organizationId,
    createdByProfileId: profileId,
    kind: data.kind,
    title: data.title,
    heldOn: data.heldOn,
    coefficient: data.coefficient,
    scheme: data.scheme,
    isAnonymous: data.isAnonymous,
    subjectId: data.subjectId ?? null,
    pointsTotal: data.pointsTotal,
    harmonizedMin: data.harmonizedMin ?? null,
    harmonizedMax: data.harmonizedMax ?? null
  });

  if (!created) {
    throw new AppError('Failed to create assessment', ErrorCodes.ASSESSMENT_CREATE_FAILED, 500);
  }

  if (data.cohortIds) {
    await setAssessmentCohorts(created.id, data.cohortIds);
  }

  return created;
}

export async function updateAssessmentService(
  assessmentId: string,
  organizationId: string,
  data: TUpdateAssessment
): Promise<TAssessment> {
  await requireAssessmentInOrg(assessmentId, organizationId);
  await assertSubjectInOrg(organizationId, data.subjectId);
  await assertCohortsInOrg(organizationId, data.cohortIds);

  const updated = await updateAssessment(assessmentId, {
    ...(data.kind !== undefined ? { kind: data.kind } : {}),
    ...(data.title !== undefined ? { title: data.title } : {}),
    ...(data.heldOn !== undefined ? { heldOn: data.heldOn } : {}),
    ...(data.coefficient !== undefined ? { coefficient: data.coefficient } : {}),
    ...(data.scheme !== undefined ? { scheme: data.scheme } : {}),
    ...(data.isAnonymous !== undefined ? { isAnonymous: data.isAnonymous } : {}),
    ...(data.subjectId !== undefined ? { subjectId: data.subjectId } : {}),
    ...(data.pointsTotal !== undefined ? { pointsTotal: data.pointsTotal } : {}),
    ...(data.harmonizedMin !== undefined ? { harmonizedMin: data.harmonizedMin } : {}),
    ...(data.harmonizedMax !== undefined ? { harmonizedMax: data.harmonizedMax } : {})
  });

  if (!updated) {
    throw new AppError('Failed to update assessment', ErrorCodes.ASSESSMENT_UPDATE_FAILED, 500);
  }

  // Absent leaves the classes alone; an empty array is an explicit "none".
  if (data.cohortIds !== undefined) {
    await setAssessmentCohorts(assessmentId, data.cohortIds);
  }

  return updated;
}

/**
 * Deletes an assessment, and with it every mark reported on it — the two child
 * tables cascade.
 *
 * No extra rule here: the destruction is the caller's decision, taken behind
 * the `assessment:delete` capability (ADMIN only) and confirmed on the screen,
 * which says what is about to be lost. A service that refused a graded paper
 * would leave a mistake nobody can undo.
 */
export async function deleteAssessmentService(assessmentId: string, organizationId: string): Promise<TAssessment> {
  await requireAssessmentInOrg(assessmentId, organizationId);

  const deleted = await deleteAssessment(assessmentId);
  if (!deleted) {
    throw new AppError('Failed to delete assessment', ErrorCodes.ASSESSMENT_DELETE_FAILED, 500);
  }

  return deleted;
}

/** An assessment with the two axes the screens read it on: its subject, and the classes that sat it. */
export interface AssessmentWithAxes extends TAssessment {
  subjectName: string | null;
  cohorts: AssessmentCohortRow[];
}

/**
 * Refuses a subject that is not this organization's, so a client cannot attach a
 * paper to a row it should not even know exists. `null` clears the subject and
 * is always allowed.
 */
async function assertSubjectInOrg(organizationId: string, subjectId: string | null | undefined): Promise<void> {
  if (!subjectId) return;

  const subjects = await listSubjects(organizationId);
  const known = subjects.some((item) => item.id === subjectId);

  if (!known) {
    throw new AppError('Subject not found', ErrorCodes.SUBJECT_NOT_FOUND, 404, 'subjectId');
  }
}

/**
 * Refuses classes that are not this organization's. Checked as a set difference
 * rather than per id: the answer must be "one of these does not belong here",
 * not a sequence of lookups that stops at the first.
 */
async function assertCohortsInOrg(organizationId: string, cohortIds: string[] | undefined): Promise<void> {
  if (!cohortIds || cohortIds.length === 0) return;

  const cohorts = await getCohortsByOrg(organizationId);
  const ownedIds = new Set(cohorts.map((item) => item.id));
  const foreignIds = cohortIds.filter((cohortId) => !ownedIds.has(cohortId));

  if (foreignIds.length > 0) {
    throw new AppError(
      'One of the selected classes does not belong to this organization',
      ErrorCodes.COHORT_NOT_FOUND,
      404,
      'cohortIds'
    );
  }
}

export async function listAssessmentsService(
  organizationId: string,
  viewer: LedgerViewer
): Promise<AssessmentWithAxes[]> {
  const assessments = await listAssessmentsByOrg(organizationId);
  const subjects = await listSubjects(organizationId);
  const cohortsByAssessment = await listCohortsForAssessments(assessments.map((item) => item.id));
  const subjectNameById = new Map(subjects.map((item) => [item.id, item.name]));
  const visibleCohortIds = await visibleCohortIdsForViewer(viewer, organizationId);

  return assessments
    .map((assessment) => ({
      ...assessment,
      subjectName: assessment.subjectId ? (subjectNameById.get(assessment.subjectId) ?? null) : null,
      cohorts: cohortsByAssessment.get(assessment.id) ?? []
    }))
    .filter((assessment) =>
      isAssessmentVisible(
        assessment.cohorts.map((cohort) => cohort.cohortId),
        visibleCohortIds
      )
    );
}

/**
 * The students the report grid opens on: the union of the classes this paper
 * targets.
 *
 * Empty when the paper targets no class — the grid then falls back to whoever
 * already has a mark, which is what it always did. This is the correction of a
 * stopgap (the grid used to open on the whole organization), not a new feature.
 */
export async function listAssessmentRosterService(
  assessmentId: string,
  organizationId: string,
  viewer: LedgerViewer
): Promise<{ profileId: string; studentName: string }[]> {
  await requireVisibleAssessment(assessmentId, organizationId, viewer);

  const cohorts = await listCohortsForAssessments([assessmentId]);
  const cohortIds = (cohorts.get(assessmentId) ?? []).map((cohort) => cohort.cohortId);

  return listStudentsInCohorts(cohortIds);
}

export async function listAssessmentResultsService(
  assessmentId: string,
  organizationId: string,
  viewer: LedgerViewer
): Promise<AssessmentResultWithStudent[]> {
  await requireVisibleAssessment(assessmentId, organizationId, viewer);

  return listResultsByAssessmentWithStudent(assessmentId);
}

export interface AssessmentLedger {
  assessments: TAssessment[];
  results: AssessmentResultWithStudent[];
}

/**
 * The whole grading ledger of one organization in a single payload: every
 * assessment and every reported mark, each row carrying its student's name. The
 * averages view derives the weighted means from this — the query layer stays out
 * of the arithmetic.
 */
export async function getAssessmentLedgerService(
  organizationId: string,
  viewer: LedgerViewer
): Promise<AssessmentLedger> {
  const [assessments, results] = await Promise.all([
    listAssessmentsByOrg(organizationId),
    listOrgResultsWithStudent(organizationId)
  ]);

  const visibleCohortIds = await visibleCohortIdsForViewer(viewer, organizationId);
  if (visibleCohortIds === null) return { assessments, results };

  const cohortsByAssessment = await listCohortsForAssessments(assessments.map((item) => item.id));
  const visibleAssessments = assessments.filter((assessment) =>
    isAssessmentVisible(
      (cohortsByAssessment.get(assessment.id) ?? []).map((cohort) => cohort.cohortId),
      visibleCohortIds
    )
  );

  // The marks follow the papers: a result of a paper he cannot see is a mark of
  // a class he does not hold, and it must not travel in the payload either.
  const visibleAssessmentIds = new Set(visibleAssessments.map((assessment) => assessment.id));
  const visibleResults = results.filter((result) => visibleAssessmentIds.has(result.assessmentId));

  return { assessments: visibleAssessments, results: visibleResults };
}

/**
 * Reports a batch of marks. `reportedByProfileId` is taken from the session, never
 * from the request body (invariant #4). The write is idempotent on
 * (assessment_id, profile_id).
 */
export async function reportAssessmentResultsService(
  assessmentId: string,
  organizationId: string,
  reporterProfileId: string,
  data: TReportResults
): Promise<TAssessmentResult[]> {
  const assessment = await requireAssessmentInOrg(assessmentId, organizationId);

  // The upper bound belongs to the paper, not to the schema: `ZReportResults`
  // does not know that this DS is marked out of 107. Checked here, where the
  // paper is in hand.
  const overTotal = data.results.filter((result) => result.value !== null && result.value > assessment.pointsTotal);

  if (overTotal.length > 0) {
    throw new AppError(
      `A mark cannot exceed the paper's total of ${assessment.pointsTotal}`,
      ErrorCodes.ASSESSMENT_MARK_OVER_TOTAL,
      400,
      'results'
    );
  }

  const rows: TNewAssessmentResult[] = data.results.map((result) => ({
    assessmentId,
    profileId: result.profileId,
    value: result.value,
    comment: result.comment ?? null,
    reportedByProfileId: reporterProfileId
  }));

  return upsertResults(rows);
}
