import type { TAssessment, TNewAssessment } from '@db/types';
import { and, asc, desc, eq, inArray } from 'drizzle-orm';

import * as schema from '@db/schema';
import { ROLE } from '@cio/utils/constants';
import { db } from '@db/drizzle';

/**
 * Query layer for the grading ledger. Pure functions, no validation, no business
 * rules — every `catch` logs the function name and rethrows.
 *
 * Nothing here joins `submission` or `exercise` (prd/scolarite/README.md
 * § Invariants #3).
 */

export async function createAssessment(data: TNewAssessment): Promise<TAssessment | null> {
  try {
    const [row] = await db.insert(schema.assessment).values(data).returning();

    return row ?? null;
  } catch (error) {
    console.error('createAssessment error:', error);
    throw new Error('Failed to create assessment');
  }
}

export async function getAssessmentById(assessmentId: string): Promise<TAssessment | null> {
  try {
    const [row] = await db.select().from(schema.assessment).where(eq(schema.assessment.id, assessmentId)).limit(1);

    return row ?? null;
  } catch (error) {
    console.error('getAssessmentById error:', error);
    throw new Error('Failed to get assessment');
  }
}

export async function listAssessmentsByOrg(organizationId: string): Promise<TAssessment[]> {
  try {
    return await db
      .select()
      .from(schema.assessment)
      .where(eq(schema.assessment.organizationId, organizationId))
      .orderBy(desc(schema.assessment.heldOn), desc(schema.assessment.createdAt));
  } catch (error) {
    console.error('listAssessmentsByOrg error:', error);
    throw new Error('Failed to list assessments');
  }
}

export async function updateAssessment(
  assessmentId: string,
  data: Partial<TNewAssessment>
): Promise<TAssessment | null> {
  try {
    const [row] = await db
      .update(schema.assessment)
      .set({ ...data, updatedAt: new Date().toISOString() })
      .where(eq(schema.assessment.id, assessmentId))
      .returning();

    return row ?? null;
  } catch (error) {
    console.error('updateAssessment error:', error);
    throw new Error('Failed to update assessment');
  }
}

/**
 * Removes an assessment.
 *
 * `assessment_result` and `assessment_cohort` both cascade on this row, so the
 * marks go with the paper — the reason the route is guarded by
 * `assessment:delete` and not by the planning capability.
 */
export async function deleteAssessment(assessmentId: string): Promise<TAssessment | null> {
  try {
    const [row] = await db.delete(schema.assessment).where(eq(schema.assessment.id, assessmentId)).returning();

    return row ?? null;
  } catch (error) {
    console.error('deleteAssessment error:', error);
    throw new Error('Failed to delete assessment');
  }
}

/** Scoped lookup: an assessment is only visible within its own organization. */
export async function getAssessmentInOrg(assessmentId: string, organizationId: string): Promise<TAssessment | null> {
  try {
    const [row] = await db
      .select()
      .from(schema.assessment)
      .where(and(eq(schema.assessment.id, assessmentId), eq(schema.assessment.organizationId, organizationId)))
      .limit(1);

    return row ?? null;
  } catch (error) {
    console.error('getAssessmentInOrg error:', error);
    throw new Error('Failed to get assessment');
  }
}

/** One class an assessment targets, with what the screens show of it. */
export interface AssessmentCohortRow {
  cohortId: string;
  name: string;
  niveau: string | null;
}

/** The classes each of these assessments targets, in one query rather than one per row. */
export async function listCohortsForAssessments(assessmentIds: string[]): Promise<Map<string, AssessmentCohortRow[]>> {
  const byAssessment = new Map<string, AssessmentCohortRow[]>();
  if (assessmentIds.length === 0) return byAssessment;

  try {
    const rows = await db
      .select({
        assessmentId: schema.assessmentCohort.assessmentId,
        cohortId: schema.cohort.id,
        name: schema.cohort.name,
        niveau: schema.cohort.niveau
      })
      .from(schema.assessmentCohort)
      .innerJoin(schema.cohort, eq(schema.cohort.id, schema.assessmentCohort.cohortId))
      .where(inArray(schema.assessmentCohort.assessmentId, assessmentIds))
      .orderBy(asc(schema.cohort.name));

    for (const row of rows) {
      const existing = byAssessment.get(row.assessmentId) ?? [];
      existing.push({ cohortId: row.cohortId, name: row.name, niveau: row.niveau });
      byAssessment.set(row.assessmentId, existing);
    }

    return byAssessment;
  } catch (error) {
    console.error('listCohortsForAssessments error:', error);
    throw new Error('Failed to list the classes of the assessments');
  }
}

/**
 * Replaces the classes an assessment targets, in one transaction.
 *
 * Replace rather than merge: the screen sends the selection it shows, so a
 * class removed there must disappear here. A half-applied change would leave a
 * paper aimed at a set nobody chose.
 */
export async function setAssessmentCohorts(assessmentId: string, cohortIds: string[]): Promise<void> {
  try {
    await db.transaction(async (tx) => {
      await tx.delete(schema.assessmentCohort).where(eq(schema.assessmentCohort.assessmentId, assessmentId));

      if (cohortIds.length === 0) return;

      await tx.insert(schema.assessmentCohort).values(cohortIds.map((cohortId) => ({ assessmentId, cohortId })));
    });
  } catch (error) {
    console.error('setAssessmentCohorts error:', error);
    throw new Error('Failed to set the classes of the assessment');
  }
}

/** The distinct student profiles enrolled in any of these classes — the union the report grid opens on. */
export async function listProfileIdsInCohorts(cohortIds: string[]): Promise<string[]> {
  if (cohortIds.length === 0) return [];

  try {
    const rows = await db
      .selectDistinct({ profileId: schema.cohortMember.profileId })
      .from(schema.cohortMember)
      .where(and(inArray(schema.cohortMember.cohortId, cohortIds), eq(schema.cohortMember.roleId, ROLE.STUDENT)));

    return rows.map((row) => row.profileId).filter((profileId): profileId is string => profileId !== null);
  } catch (error) {
    console.error('listProfileIdsInCohorts error:', error);
    throw new Error('Failed to list the students of the classes');
  }
}

/**
 * One student of a class, as the report grid lists them.
 *
 * `cohortIds` carries **every** targeted class this student sits in, not one:
 * on a DS commun a pupil can belong to two of them, and the grid's class filter
 * must show him under each. One line per student all the same — the grid holds
 * one mark per copy, not one per class.
 */
export interface CohortStudentRow {
  profileId: string;
  studentName: string;
  cohortIds: string[];
}

/**
 * The students of these classes, named, one line each.
 *
 * Ordered by name because that is how a marker reads a pile of copies. The
 * duplicate a student sitting in two targeted classes would produce is folded
 * here rather than in SQL: what the caller wants is a roster, and the classes he
 * belongs to travel with him.
 */
export async function listStudentsInCohorts(cohortIds: string[]): Promise<CohortStudentRow[]> {
  if (cohortIds.length === 0) return [];

  try {
    const rows = await db
      .select({
        profileId: schema.profile.id,
        studentName: schema.profile.fullname,
        cohortId: schema.cohortMember.cohortId
      })
      .from(schema.cohortMember)
      .innerJoin(schema.profile, eq(schema.profile.id, schema.cohortMember.profileId))
      .where(and(inArray(schema.cohortMember.cohortId, cohortIds), eq(schema.cohortMember.roleId, ROLE.STUDENT)))
      .orderBy(asc(schema.profile.fullname));

    const byProfile = new Map<string, CohortStudentRow>();

    for (const row of rows) {
      const known = byProfile.get(row.profileId);

      if (known) {
        known.cohortIds.push(row.cohortId);
        continue;
      }

      byProfile.set(row.profileId, {
        profileId: row.profileId,
        studentName: row.studentName ?? '',
        cohortIds: [row.cohortId]
      });
    }

    return [...byProfile.values()];
  } catch (error) {
    console.error('listStudentsInCohorts error:', error);
    throw new Error('Failed to list the students of the classes');
  }
}
