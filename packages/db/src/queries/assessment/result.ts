import type { TAssessmentResult, TNewAssessmentResult } from '@db/types';

import * as schema from '@db/schema';
import { db } from '@db/drizzle';
import { eq, getTableColumns, sql } from 'drizzle-orm';

/**
 * A result row carrying the student's display name, joined from `profile`. The
 * report grid and the averages view both key on the person, not the profile id,
 * so the name travels with every row. `profile` is not `submission` or
 * `exercise` — invariant #3 is about the numeric gradebook, not identity.
 */
export interface AssessmentResultWithStudent extends TAssessmentResult {
  studentName: string;
  studentEmail: string | null;
}

const resultWithStudentSelection = {
  ...getTableColumns(schema.assessmentResult),
  studentName: schema.profile.fullname,
  studentEmail: schema.profile.email
};

export async function listResultsByAssessment(assessmentId: string): Promise<TAssessmentResult[]> {
  try {
    return await db
      .select()
      .from(schema.assessmentResult)
      .where(eq(schema.assessmentResult.assessmentId, assessmentId))
      .orderBy(schema.assessmentResult.reportedAt);
  } catch (error) {
    console.error('listResultsByAssessment error:', error);
    throw new Error('Failed to list assessment results');
  }
}

export async function listResultsByAssessmentWithStudent(assessmentId: string): Promise<AssessmentResultWithStudent[]> {
  try {
    return await db
      .select(resultWithStudentSelection)
      .from(schema.assessmentResult)
      .innerJoin(schema.profile, eq(schema.profile.id, schema.assessmentResult.profileId))
      .where(eq(schema.assessmentResult.assessmentId, assessmentId))
      .orderBy(schema.profile.fullname);
  } catch (error) {
    console.error('listResultsByAssessmentWithStudent error:', error);
    throw new Error('Failed to list assessment results');
  }
}

/**
 * Every result across every assessment of one organization, for the averages
 * view. Joins `assessment` only to carry the `organization_id` filter.
 */
export async function listOrgResultsWithStudent(organizationId: string): Promise<AssessmentResultWithStudent[]> {
  try {
    return await db
      .select(resultWithStudentSelection)
      .from(schema.assessmentResult)
      .innerJoin(schema.assessment, eq(schema.assessment.id, schema.assessmentResult.assessmentId))
      .innerJoin(schema.profile, eq(schema.profile.id, schema.assessmentResult.profileId))
      .where(eq(schema.assessment.organizationId, organizationId))
      .orderBy(schema.profile.fullname);
  } catch (error) {
    console.error('listOrgResultsWithStudent error:', error);
    throw new Error('Failed to list organization assessment results');
  }
}

/**
 * Writes a batch of marks for one assessment. Idempotent on the
 * (assessment_id, profile_id) unique constraint: replaying the same batch
 * updates the rows in place instead of duplicating them.
 */
export async function upsertResults(rows: TNewAssessmentResult[]): Promise<TAssessmentResult[]> {
  if (rows.length === 0) return [];

  try {
    return await db
      .insert(schema.assessmentResult)
      .values(rows)
      .onConflictDoUpdate({
        target: [schema.assessmentResult.assessmentId, schema.assessmentResult.profileId],
        set: {
          value: sql`excluded.value`,
          comment: sql`excluded.comment`,
          reportedByProfileId: sql`excluded.reported_by_profile_id`,
          reportedAt: sql`now()`
        }
      })
      .returning();
  } catch (error) {
    console.error('upsertResults error:', error);
    throw new Error('Failed to upsert assessment results');
  }
}
