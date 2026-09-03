import type { TAcademicTerm, TNewAcademicTerm } from '@db/types';
import { and, asc, eq, lte, gte, ne } from 'drizzle-orm';

import * as schema from '@db/schema';
import { db } from '@db/drizzle';

/**
 * Query layer for the academic terms of an organization. Pure functions, no
 * validation, no business rules — the non-overlap rule lives in the service,
 * because it is a statement about the other rows.
 */

/** Ordered as the screen shows them: by position, then by start date. */
export async function listAcademicTerms(organizationId: string): Promise<TAcademicTerm[]> {
  try {
    return await db
      .select()
      .from(schema.academicTerm)
      .where(eq(schema.academicTerm.organizationId, organizationId))
      .orderBy(asc(schema.academicTerm.position), asc(schema.academicTerm.startsOn));
  } catch (error) {
    console.error('listAcademicTerms error:', error);
    throw new Error('Failed to list academic terms');
  }
}

export async function getAcademicTermById(termId: string): Promise<TAcademicTerm | null> {
  try {
    const [row] = await db.select().from(schema.academicTerm).where(eq(schema.academicTerm.id, termId)).limit(1);

    return row ?? null;
  } catch (error) {
    console.error('getAcademicTermById error:', error);
    throw new Error('Failed to get academic term');
  }
}

/**
 * Terms of this organization whose inclusive interval overlaps [startsOn,
 * endsOn]. `excludeTermId` lets an update ignore the row being edited, which
 * always overlaps itself.
 *
 * Two intervals overlap when each starts no later than the other ends — the
 * comparison is on dates stored as `YYYY-MM-DD`, so it is both a lexicographic
 * and a chronological one.
 */
export async function findOverlappingAcademicTerms(
  organizationId: string,
  startsOn: string,
  endsOn: string,
  excludeTermId?: string
): Promise<TAcademicTerm[]> {
  try {
    const overlaps = and(
      eq(schema.academicTerm.organizationId, organizationId),
      lte(schema.academicTerm.startsOn, endsOn),
      gte(schema.academicTerm.endsOn, startsOn),
      excludeTermId ? ne(schema.academicTerm.id, excludeTermId) : undefined
    );

    return await db.select().from(schema.academicTerm).where(overlaps).orderBy(asc(schema.academicTerm.startsOn));
  } catch (error) {
    console.error('findOverlappingAcademicTerms error:', error);
    throw new Error('Failed to check academic term overlap');
  }
}

export async function createAcademicTerm(data: TNewAcademicTerm): Promise<TAcademicTerm | null> {
  try {
    const [row] = await db.insert(schema.academicTerm).values(data).returning();

    return row ?? null;
  } catch (error) {
    console.error('createAcademicTerm error:', error);
    throw new Error('Failed to create academic term');
  }
}

export async function updateAcademicTerm(
  termId: string,
  data: Partial<TNewAcademicTerm>
): Promise<TAcademicTerm | null> {
  try {
    const [row] = await db
      .update(schema.academicTerm)
      .set({ ...data, updatedAt: new Date().toISOString() })
      .where(eq(schema.academicTerm.id, termId))
      .returning();

    return row ?? null;
  } catch (error) {
    console.error('updateAcademicTerm error:', error);
    throw new Error('Failed to update academic term');
  }
}

export async function deleteAcademicTerm(termId: string): Promise<TAcademicTerm | null> {
  try {
    const [row] = await db.delete(schema.academicTerm).where(eq(schema.academicTerm.id, termId)).returning();

    return row ?? null;
  } catch (error) {
    console.error('deleteAcademicTerm error:', error);
    throw new Error('Failed to delete academic term');
  }
}
