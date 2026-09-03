import type { TCoefficientGrid, TCoefficientGridEntry, TNewCoefficientGrid } from '@db/types';
import { asc, eq, inArray } from 'drizzle-orm';

import * as schema from '@db/schema';
import { db } from '@db/drizzle';

/** Query layer for the coefficient grids. Pure functions, no validation, no business rules. */

export async function listCoefficientGrids(organizationId: string): Promise<TCoefficientGrid[]> {
  try {
    return await db
      .select()
      .from(schema.coefficientGrid)
      .where(eq(schema.coefficientGrid.organizationId, organizationId))
      .orderBy(asc(schema.coefficientGrid.position), asc(schema.coefficientGrid.name));
  } catch (error) {
    console.error('listCoefficientGrids error:', error);
    throw new Error('Failed to list coefficient grids');
  }
}

export async function getCoefficientGridById(gridId: string): Promise<TCoefficientGrid | null> {
  try {
    const [row] = await db.select().from(schema.coefficientGrid).where(eq(schema.coefficientGrid.id, gridId)).limit(1);

    return row ?? null;
  } catch (error) {
    console.error('getCoefficientGridById error:', error);
    throw new Error('Failed to get the coefficient grid');
  }
}

/** Every weight of these grids, so a page of grids costs one query and not one per grid. */
export async function listCoefficientGridEntries(gridIds: string[]): Promise<TCoefficientGridEntry[]> {
  if (gridIds.length === 0) return [];

  try {
    return await db
      .select()
      .from(schema.coefficientGridEntry)
      .where(inArray(schema.coefficientGridEntry.gridId, gridIds));
  } catch (error) {
    console.error('listCoefficientGridEntries error:', error);
    throw new Error('Failed to list the coefficient grid entries');
  }
}

export async function createCoefficientGrid(data: TNewCoefficientGrid): Promise<TCoefficientGrid | null> {
  try {
    const [row] = await db.insert(schema.coefficientGrid).values(data).returning();

    return row ?? null;
  } catch (error) {
    console.error('createCoefficientGrid error:', error);
    throw new Error('Failed to create the coefficient grid');
  }
}

export async function updateCoefficientGrid(
  gridId: string,
  data: Partial<TNewCoefficientGrid>
): Promise<TCoefficientGrid | null> {
  try {
    const [row] = await db
      .update(schema.coefficientGrid)
      .set({ ...data, updatedAt: new Date().toISOString() })
      .where(eq(schema.coefficientGrid.id, gridId))
      .returning();

    return row ?? null;
  } catch (error) {
    console.error('updateCoefficientGrid error:', error);
    throw new Error('Failed to update the coefficient grid');
  }
}

export async function deleteCoefficientGrid(gridId: string): Promise<TCoefficientGrid | null> {
  try {
    const [row] = await db.delete(schema.coefficientGrid).where(eq(schema.coefficientGrid.id, gridId)).returning();

    return row ?? null;
  } catch (error) {
    console.error('deleteCoefficientGrid error:', error);
    throw new Error('Failed to delete the coefficient grid');
  }
}

/**
 * Replaces a grid's weights in one transaction.
 *
 * Replace rather than merge: a subject the screen no longer lists must lose its
 * entry, because an absent entry is what excludes it from the computation.
 */
export async function setCoefficientGridEntries(
  gridId: string,
  entries: { subjectId: string; coefficient: number }[]
): Promise<void> {
  try {
    await db.transaction(async (tx) => {
      await tx.delete(schema.coefficientGridEntry).where(eq(schema.coefficientGridEntry.gridId, gridId));

      if (entries.length === 0) return;

      await tx.insert(schema.coefficientGridEntry).values(entries.map((entry) => ({ ...entry, gridId })));
    });
  } catch (error) {
    console.error('setCoefficientGridEntries error:', error);
    throw new Error('Failed to set the coefficient grid entries');
  }
}
