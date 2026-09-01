import type { TAssessment, TNewAssessment } from '@db/types';
import { and, desc, eq } from 'drizzle-orm';

import * as schema from '@db/schema';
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
