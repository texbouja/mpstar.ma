import type { TCreateAssessment, TReportResults, TUpdateAssessment } from '@cio/utils/validation/assessment';
import {
  type AssessmentResultWithStudent,
  createAssessment,
  getAssessmentInOrg,
  listAssessmentsByOrg,
  listOrgResultsWithStudent,
  listResultsByAssessmentWithStudent,
  updateAssessment,
  upsertResults
} from '@cio/db/queries/assessment';
import type { TAssessment, TAssessmentResult, TNewAssessmentResult } from '@cio/db/types';

import { AppError, ErrorCodes } from '@api/utils/errors';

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

export async function createAssessmentService(
  organizationId: string,
  profileId: string,
  data: TCreateAssessment
): Promise<TAssessment> {
  const created = await createAssessment({
    organizationId,
    createdByProfileId: profileId,
    kind: data.kind,
    title: data.title,
    heldOn: data.heldOn,
    coefficient: data.coefficient,
    scheme: data.scheme,
    isAnonymous: data.isAnonymous
  });

  if (!created) {
    throw new AppError('Failed to create assessment', ErrorCodes.ASSESSMENT_CREATE_FAILED, 500);
  }

  return created;
}

export async function updateAssessmentService(
  assessmentId: string,
  organizationId: string,
  data: TUpdateAssessment
): Promise<TAssessment> {
  await requireAssessmentInOrg(assessmentId, organizationId);

  const updated = await updateAssessment(assessmentId, {
    ...(data.kind !== undefined ? { kind: data.kind } : {}),
    ...(data.title !== undefined ? { title: data.title } : {}),
    ...(data.heldOn !== undefined ? { heldOn: data.heldOn } : {}),
    ...(data.coefficient !== undefined ? { coefficient: data.coefficient } : {}),
    ...(data.scheme !== undefined ? { scheme: data.scheme } : {}),
    ...(data.isAnonymous !== undefined ? { isAnonymous: data.isAnonymous } : {})
  });

  if (!updated) {
    throw new AppError('Failed to update assessment', ErrorCodes.ASSESSMENT_UPDATE_FAILED, 500);
  }

  return updated;
}

export async function listAssessmentsService(organizationId: string): Promise<TAssessment[]> {
  return listAssessmentsByOrg(organizationId);
}

export async function listAssessmentResultsService(
  assessmentId: string,
  organizationId: string
): Promise<AssessmentResultWithStudent[]> {
  await requireAssessmentInOrg(assessmentId, organizationId);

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
export async function getAssessmentLedgerService(organizationId: string): Promise<AssessmentLedger> {
  const [assessments, results] = await Promise.all([
    listAssessmentsByOrg(organizationId),
    listOrgResultsWithStudent(organizationId)
  ]);

  return { assessments, results };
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
  await requireAssessmentInOrg(assessmentId, organizationId);

  const rows: TNewAssessmentResult[] = data.results.map((result) => ({
    assessmentId,
    profileId: result.profileId,
    value: result.value,
    comment: result.comment ?? null,
    reportedByProfileId: reporterProfileId
  }));

  return upsertResults(rows);
}
