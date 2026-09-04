import {
  type BulletinAssessment,
  type BulletinReading,
  assessmentsForCohort,
  assessmentsInTerm,
  readBulletin
} from '@cio/core/services/assessment/bulletin';
import {
  getAcademicTermById,
  getCoefficientGridById,
  listCoefficientGridEntries,
  listAssessmentsByOrg,
  listCohortsForAssessments,
  listOrgResultsWithStudent,
  listProfileIdsInCohorts,
  listSubjects
} from '@cio/db/queries/assessment';
import { getCohortMembers } from '@cio/db/queries/cohort';
import type { TBulletinQuery } from '@cio/utils/validation/assessment';

import { AppError, ErrorCodes } from '@api/utils/errors';
import { type LedgerViewer, isAssessmentVisible, visibleCohortIdsForViewer } from './scope';

/**
 * Assembles the three readings of the ledger for one term, one class and
 * possibly one grid.
 *
 * The arithmetic lives in `@cio/core/services/assessment/bulletin`, over plain
 * data. This service only fetches, checks that everything named belongs to the
 * organization, and hands the numbers over — which is why the whole computation
 * is testable without a database.
 */

export interface BulletinPayload extends BulletinReading {
  termId: string | null;
  cohortId: string | null;
  gridId: string | null;
}

export async function getBulletinService(
  organizationId: string,
  query: TBulletinQuery,
  viewer: LedgerViewer
): Promise<BulletinPayload> {
  const visibleCohortIds = await visibleCohortIdsForViewer(viewer, organizationId);

  // A class he does not hold is not there for him — the same 404 as a class of
  // another organization, and for the same reason: a refusal must not teach
  // that the row exists.
  if (visibleCohortIds !== null && query.cohortId && !visibleCohortIds.has(query.cohortId)) {
    throw new AppError('Class not found', ErrorCodes.CLASS_NOT_FOUND, 404, 'cohortId');
  }

  const term = query.termId ? await getAcademicTermById(query.termId) : null;
  if (query.termId && (!term || term.organizationId !== organizationId)) {
    throw new AppError('Academic term not found', ErrorCodes.ACADEMIC_TERM_NOT_FOUND, 404, 'termId');
  }

  const grid = query.gridId ? await getCoefficientGridById(query.gridId) : null;
  if (query.gridId && (!grid || grid.organizationId !== organizationId)) {
    throw new AppError('Coefficient grid not found', ErrorCodes.COEFFICIENT_GRID_NOT_FOUND, 404, 'gridId');
  }

  const [rawAssessments, results, subjects] = await Promise.all([
    listAssessmentsByOrg(organizationId),
    listOrgResultsWithStudent(organizationId),
    listSubjects(organizationId)
  ]);

  const cohortsByAssessment = await listCohortsForAssessments(rawAssessments.map((item) => item.id));
  const subjectNameById = new Map(subjects.map((item) => [item.id, item.name]));

  const allAssessments: BulletinAssessment[] = rawAssessments.map((assessment) => ({
    id: assessment.id,
    title: assessment.title,
    heldOn: assessment.heldOn,
    coefficient: assessment.coefficient,
    pointsTotal: assessment.pointsTotal,
    harmonizedMin: assessment.harmonizedMin,
    harmonizedMax: assessment.harmonizedMax,
    subjectId: assessment.subjectId,
    subjectName: assessment.subjectId ? (subjectNameById.get(assessment.subjectId) ?? null) : null,
    cohortIds: (cohortsByAssessment.get(assessment.id) ?? []).map((cohort) => cohort.cohortId)
  }));

  const readable = allAssessments.filter((assessment) => isAssessmentVisible(assessment.cohortIds, visibleCohortIds));
  const inTerm = assessmentsInTerm(readable, term);
  const assessments = assessmentsForCohort(inTerm, query.cohortId ?? null);

  // The marks are cut to the same portée as the papers, and *before* the roster
  // is derived from them: with no class picked the students come out of the
  // marks themselves, so an unfiltered list would name pupils of classes this
  // reader does not hold.
  const readableIds = new Set(readable.map((assessment) => assessment.id));
  const readableResults = results.filter((result) => readableIds.has(result.assessmentId));

  // Who is read: the class when one is picked, otherwise everyone who has a
  // mark. Without a class the roster is derived from the marks themselves —
  // there is no organization-wide list of students that would be right here.
  const students = await resolveStudents(organizationId, query.cohortId ?? null, readableResults);

  const gridEntries = grid ? await listCoefficientGridEntries([grid.id]) : [];
  const reading = readBulletin({
    students,
    assessments,
    results: readableResults.map((result) => ({
      assessmentId: result.assessmentId,
      profileId: result.profileId,
      value: result.value
    })),
    grid: grid
      ? {
          id: grid.id,
          name: grid.name,
          entries: gridEntries.map((entry) => ({ subjectId: entry.subjectId, coefficient: entry.coefficient }))
        }
      : null
  });

  return {
    ...reading,
    termId: term?.id ?? null,
    cohortId: query.cohortId ?? null,
    gridId: grid?.id ?? null
  };
}

/** The class's students, or — with no class picked — everyone the ledger already knows a mark for. */
async function resolveStudents(
  organizationId: string,
  cohortId: string | null,
  results: { profileId: string; studentName: string }[]
): Promise<{ profileId: string; studentName: string }[]> {
  const nameByProfile = new Map(results.map((result) => [result.profileId, result.studentName]));

  if (!cohortId) {
    return [...nameByProfile.entries()]
      .map(([profileId, studentName]) => ({ profileId, studentName }))
      .sort((first, second) => first.studentName.localeCompare(second.studentName));
  }

  const members = await getCohortMembers(cohortId);
  const enrolledIds = await listProfileIdsInCohorts([cohortId]);
  const enrolled = new Set(enrolledIds);

  return members
    .filter((member) => member.profileId !== null && enrolled.has(member.profileId))
    .map((member) => ({
      profileId: member.profileId!,
      studentName: nameByProfile.get(member.profileId!) ?? member.profile?.fullname ?? member.email ?? ''
    }))
    .sort((first, second) => first.studentName.localeCompare(second.studentName));
}
