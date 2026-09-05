import type { TNewSeance, TSeance } from '@db/types';
import { and, asc, eq, gte, inArray, lt, ne } from 'drizzle-orm';

import * as schema from '@db/schema';
import { db } from '@db/drizzle';

/**
 * Query layer for the timetable. Pure functions, no rules; every `catch` logs
 * the function name and rethrows.
 *
 * **Everything is wall-clock.** `starts_local` is a timestamp without a zone,
 * compared as text would be, and no query here converts anything: « lundi 8 h »
 * is 8 o'clock whatever offset is in force that day (§ 5.2).
 */

/**
 * `YYYY-MM-DDTHH:MM:SS` — the shape every reader expects.
 *
 * Postgres hands a `timestamp` back **space-separated** (`2026-09-01 08:00:00`),
 * and that single character breaks the chain silently: a `datetime-local` input
 * refuses the value, shows itself empty, and the Save button stays disabled — no
 * request is ever sent, so nothing appears in a log. Normalised here, once, at
 * the only place the value leaves the database.
 */
function toIsoLocal(value: string): string {
  return value.replace(' ', 'T');
}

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
  /** `null` quand la séance vise la classe entière — le cas courant. */
  groupId: string | null;
  groupName: string | null;
  room: string | null;
  startsLocal: string;
  endsLocal: string;
  timezone: string;
  ruleId: string | null;
  isDetached: boolean;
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
  groupId: schema.seance.groupId,
  groupName: schema.classGroup.name,
  room: schema.seance.room,
  startsLocal: schema.seance.startsLocal,
  endsLocal: schema.seance.endsLocal,
  timezone: schema.seance.timezone,
  ruleId: schema.seance.ruleId,
  isDetached: schema.seance.isDetached
};

/**
 * The séances of an organization inside a wall-clock window, ordered as a week
 * is read.
 *
 * The teacher join is a **left** join: a slot laid down before anyone was put in
 * front of it is a normal state, not a missing row. The window is half-open —
 * `[from, to)` — so two consecutive weeks never both claim the séance sitting on
 * the boundary.
 */
export async function listSeancesInWindow(options: {
  organizationId: string;
  /** `YYYY-MM-DD`, inclusive. */
  from: string;
  /** `YYYY-MM-DD`, exclusive. */
  to: string;
  cohortIds?: string[];
  teacherProfileId?: string;
}): Promise<SeanceRow[]> {
  try {
    const filters = [
      eq(schema.seance.organizationId, options.organizationId),
      gte(schema.seance.startsLocal, `${options.from}T00:00:00`),
      lt(schema.seance.startsLocal, `${options.to}T00:00:00`)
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
      .leftJoin(schema.classGroup, eq(schema.classGroup.id, schema.seance.groupId))
      .where(and(...filters))
      .orderBy(asc(schema.seance.startsLocal), asc(schema.cohort.name));

    return rows.map((row) => ({
      ...row,
      startsLocal: toIsoLocal(row.startsLocal),
      endsLocal: toIsoLocal(row.endsLocal)
    }));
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

/** Writes a whole materialisation at once: a half-written rule is a timetable nobody can trust. */
export async function createSeances(rows: TNewSeance[]): Promise<number> {
  if (rows.length === 0) return 0;

  try {
    const created = await db.insert(schema.seance).values(rows).returning({ id: schema.seance.id });

    return created.length;
  } catch (error) {
    console.error('createSeances error:', error);
    throw new Error('Failed to materialise the rule');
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
    const removed = await db
      .delete(schema.seance)
      .where(eq(schema.seance.id, seanceId))
      .returning({ id: schema.seance.id });

    return removed.length > 0;
  } catch (error) {
    console.error('deleteSeance error:', error);
    throw new Error('Failed to delete the séance');
  }
}

/**
 * Clears the occurrences a rule owns from `fromDay` onwards — **except those
 * somebody has touched**.
 *
 * That exception is the whole point of `is_detached`: a séance moved to another
 * room or another hour is a decision, and regenerating the rule must not undo
 * it. Deleting a detached occurrence is done by hand, on its line.
 */
export async function deleteRuleSeancesFrom(ruleId: string, fromDay: string): Promise<number> {
  try {
    const removed = await db
      .delete(schema.seance)
      .where(
        and(
          eq(schema.seance.ruleId, ruleId),
          gte(schema.seance.startsLocal, `${fromDay}T00:00:00`),
          ne(schema.seance.isDetached, true)
        )
      )
      .returning({ id: schema.seance.id });

    return removed.length;
  } catch (error) {
    console.error('deleteRuleSeancesFrom error:', error);
    throw new Error('Failed to clear the occurrences of this rule');
  }
}

/** The days a rule already occupies from `fromDay` on, detached ones included — what materialisation must not duplicate. */
export async function listRuleOccupiedDays(ruleId: string, fromDay: string): Promise<string[]> {
  try {
    const rows = await db
      .select({ startsLocal: schema.seance.startsLocal })
      .from(schema.seance)
      .where(and(eq(schema.seance.ruleId, ruleId), gte(schema.seance.startsLocal, `${fromDay}T00:00:00`)));

    return rows.map((row) => row.startsLocal.slice(0, 10));
  } catch (error) {
    console.error('listRuleOccupiedDays error:', error);
    throw new Error('Failed to read the occurrences of this rule');
  }
}
