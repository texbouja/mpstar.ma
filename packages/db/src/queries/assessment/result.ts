import type { TAssessmentResult, TNewAssessmentResult } from '@db/types';

import * as schema from '@db/schema';
import { db } from '@db/drizzle';
import { eq, sql } from 'drizzle-orm';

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
