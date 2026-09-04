import type { TNewSeance, TSeance } from '@db/types';
import { and, asc, eq, gte, inArray, lt } from 'drizzle-orm';

import * as schema from '@db/schema';
import { db } from '@db/drizzle';

/**
 * Query layer for the timetable. Pure functions, no rules; every `catch` logs
 * the function name and rethrows.
 *
 * Nothing here generates a séance from a rule — the timetable *is* the rows
 * (model A, prd/scolarite/classes-seances-assiduite.md § 5.1).
 */

/** One séance with what a grid shows of it: its class, its subject, and who stands in front. */
export interface SeanceRow {
  id: string;
  cohortId: string;
  cohortName: string;
  subjectId: string;
  subjectName: string;
  subjectShortName: string;
  teacherProfileId: string | null;
  teacherName: string | null;
  room: string | null;
  startsAt: string;
  endsAt: string;
}

const seanceSelection = {
  id: schema.seance.id,
  cohortId: schema.seance.cohortId,
  cohortName: schema.cohort.name,
  subjectId: schema.subject.id,
  subjectName: schema.subject.name,
  subjectShortName: schema.subject.shortName,
  teacherProfileId: schema.seance.teacherProfileId,
  teacherName: schema.profile.fullname,
  room: schema.seance.room,
  startsAt: schema.seance.startsAt,
  endsAt: schema.seance.endsAt
};

/**
 * The séances of an organization inside a window, ordered as a week is read.
 *
 * The teacher join is a **left** join: a slot laid down before anyone was put in
 * front of it is a normal state, not a missing row.
 *
 * The window is half-open — `[from, to)` — so two consecutive weeks never both
 * claim the séance that sits exactly on the boundary.
 */
export async function listSeancesInWindow(options: {
  organizationId: string;
  from: string;
  to: string;
  cohortIds?: string[];
  teacherProfileId?: string;
}): Promise<SeanceRow[]> {
  try {
    const filters = [
      eq(schema.seance.organizationId, options.organizationId),
      gte(schema.seance.startsAt, options.from),
      lt(schema.seance.startsAt, options.to)
    ];

    if (options.cohortIds) {
      if (options.cohortIds.length === 0) return [];

      filters.push(inArray(schema.seance.cohortId, options.cohortIds));
    }

    if (options.teacherProfileId) {
      filters.push(eq(schema.seance.teacherProfileId, options.teacherProfileId));
    }

    const rows = await db
      .select(seanceSelection)
      .from(schema.seance)
      .innerJoin(schema.cohort, eq(schema.cohort.id, schema.seance.cohortId))
      .innerJoin(schema.subject, eq(schema.subject.id, schema.seance.subjectId))
      .leftJoin(schema.profile, eq(schema.profile.id, schema.seance.teacherProfileId))
      .where(and(...filters))
      .orderBy(asc(schema.seance.startsAt), asc(schema.cohort.name));

    return rows;
  } catch (error) {
    console.error('listSeancesInWindow error:', error);
    throw new Error('Failed to list the séances');
  }
}

export async function createSeance(data: TNewSeance): Promise<TSeance | null> {
  try {
    const [row] = await db.insert(schema.seance).values(data).returning();

    return row ?? null;
  } catch (error) {
    console.error('createSeance error:', error);
    throw new Error('Failed to create the séance');
  }
}

/** Writes a whole duplicated week at once: a half-copied week is a timetable nobody can trust. */
export async function createSeances(rows: TNewSeance[]): Promise<number> {
  if (rows.length === 0) return 0;

  try {
    const created = await db.insert(schema.seance).values(rows).returning({ id: schema.seance.id });

    return created.length;
  } catch (error) {
    console.error('createSeances error:', error);
    throw new Error('Failed to duplicate the week');
  }
}

/** Scoped lookup: a séance is only ever read inside its own organization. */
export async function getSeanceInOrg(seanceId: string, organizationId: string): Promise<TSeance | null> {
  try {
    const [row] = await db
      .select()
      .from(schema.seance)
      .where(and(eq(schema.seance.id, seanceId), eq(schema.seance.organizationId, organizationId)))
      .limit(1);

    return row ?? null;
  } catch (error) {
    console.error('getSeanceInOrg error:', error);
    throw new Error('Failed to get the séance');
  }
}

export async function updateSeance(seanceId: string, data: Partial<TNewSeance>): Promise<TSeance | null> {
  try {
    const [row] = await db
      .update(schema.seance)
      .set({ ...data, updatedAt: new Date().toISOString() })
      .where(eq(schema.seance.id, seanceId))
      .returning();

    return row ?? null;
  } catch (error) {
    console.error('updateSeance error:', error);
    throw new Error('Failed to update the séance');
  }
}

export async function deleteSeance(seanceId: string): Promise<boolean> {
  try {
    const removed = await db.delete(schema.seance).where(eq(schema.seance.id, seanceId)).returning({
      id: schema.seance.id
    });

    return removed.length > 0;
  } catch (error) {
    console.error('deleteSeance error:', error);
    throw new Error('Failed to delete the séance');
  }
}
