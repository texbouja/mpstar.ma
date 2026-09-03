import type { TNewSubject, TSubject } from '@db/types';
import { and, asc, eq, inArray } from 'drizzle-orm';

import * as schema from '@db/schema';
import { db } from '@db/drizzle';

/**
 * Query layer for the subjects an organization teaches. Pure functions, no
 * validation, no business rules.
 */

/** Ordered as the screens show them: by position, then by name for ties. */
export async function listSubjects(organizationId: string): Promise<TSubject[]> {
  try {
    return await db
      .select()
      .from(schema.subject)
      .where(eq(schema.subject.organizationId, organizationId))
      .orderBy(asc(schema.subject.position), asc(schema.subject.name));
  } catch (error) {
    console.error('listSubjects error:', error);
    throw new Error('Failed to list subjects');
  }
}

export async function getSubjectById(subjectId: string): Promise<TSubject | null> {
  try {
    const [row] = await db.select().from(schema.subject).where(eq(schema.subject.id, subjectId)).limit(1);

    return row ?? null;
  } catch (error) {
    console.error('getSubjectById error:', error);
    throw new Error('Failed to get subject');
  }
}

/**
 * The subjects of this organization among the given ids. Used to check that a
 * reorder names this organization's rows and nothing else, in one query rather
 * than one per id.
 */
export async function listSubjectsByIds(organizationId: string, subjectIds: string[]): Promise<TSubject[]> {
  if (subjectIds.length === 0) return [];

  try {
    return await db
      .select()
      .from(schema.subject)
      .where(and(eq(schema.subject.organizationId, organizationId), inArray(schema.subject.id, subjectIds)));
  } catch (error) {
    console.error('listSubjectsByIds error:', error);
    throw new Error('Failed to list subjects by ids');
  }
}

export async function createSubject(data: TNewSubject): Promise<TSubject | null> {
  try {
    const [row] = await db.insert(schema.subject).values(data).returning();

    return row ?? null;
  } catch (error) {
    console.error('createSubject error:', error);
    throw new Error('Failed to create subject');
  }
}

export async function updateSubject(subjectId: string, data: Partial<TNewSubject>): Promise<TSubject | null> {
  try {
    const [row] = await db
      .update(schema.subject)
      .set({ ...data, updatedAt: new Date().toISOString() })
      .where(eq(schema.subject.id, subjectId))
      .returning();

    return row ?? null;
  } catch (error) {
    console.error('updateSubject error:', error);
    throw new Error('Failed to update subject');
  }
}

export async function deleteSubject(subjectId: string): Promise<TSubject | null> {
  try {
    const [row] = await db.delete(schema.subject).where(eq(schema.subject.id, subjectId)).returning();

    return row ?? null;
  } catch (error) {
    console.error('deleteSubject error:', error);
    throw new Error('Failed to delete subject');
  }
}

/** Writes the new order in one transaction: a half-applied reorder is a list nobody can read. */
export async function reorderSubjects(subjectIds: string[]): Promise<void> {
  try {
    await db.transaction(async (tx) => {
      for (const [position, subjectId] of subjectIds.entries()) {
        await tx.update(schema.subject).set({ position }).where(eq(schema.subject.id, subjectId));
      }
    });
  } catch (error) {
    console.error('reorderSubjects error:', error);
    throw new Error('Failed to reorder subjects');
  }
}
