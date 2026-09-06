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
  /** `cours`, `tp`, `tipe` ou `preparation`. */
  type: string;
  subjectId: string | null;
  subjectName: string | null;
  subjectShortName: string | null;
  /**
   * Ceux qui assurent l'heure, dans l'ordre des noms.
   *
   * Une liste et non un champ : le TIPE se tient à deux, et une lecture qui
   * rendrait « le » professeur devrait choisir lequel taire.
   */
  teachers: { profileId: string; name: string }[];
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
  type: schema.seance.type,
  subjectId: schema.subject.id,
  subjectName: schema.subject.name,
  subjectShortName: schema.subject.shortName,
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

    // « Les heures que j'assure » se lit dans la liaison. Un `inArray` sur une
    // sous-requête plutôt qu'une jointure : joindre dupliquerait la séance
    // co-animée autant de fois qu'elle a de professeurs.
    if (options.teacherProfileId) {
      filters.push(
        inArray(
          schema.seance.id,
          db
            .select({ id: schema.seanceTeacher.seanceId })
            .from(schema.seanceTeacher)
            .where(eq(schema.seanceTeacher.profileId, options.teacherProfileId))
        )
      );
    }

    const rows = await db
      .select(seanceSelection)
      .from(schema.seance)
      .innerJoin(schema.cohort, eq(schema.cohort.id, schema.seance.cohortId))
      // **Une jointure externe, et c'est vital** : une étude, un DS ou un
      // atelier n'ont pas de matière, et un `innerJoin` les ferait disparaître
      // de la grille — présentes en base, invisibles à l'écran.
      .leftJoin(schema.subject, eq(schema.subject.id, schema.seance.subjectId))
      .leftJoin(schema.classGroup, eq(schema.classGroup.id, schema.seance.groupId))
      .where(and(...filters))
      .orderBy(asc(schema.seance.startsLocal), asc(schema.cohort.name));

    // Les professeurs sont lus en une seule requête pour toute la fenêtre, puis
    // rattachés en mémoire : une jointure aurait rendu la séance co-animée deux
    // fois, et la grille l'aurait dessinée deux fois.
    const teachersBySeance = await listTeachersOfSeances(rows.map((row) => row.id));

    return rows.map((row) => ({
      ...row,
      teachers: teachersBySeance.get(row.id) ?? [],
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

/**
 * Writes a whole materialisation at once: a half-written rule is a timetable
 * nobody can trust.
 *
 * Rend les identifiants et non un compte : la co-animation se pose ensuite sur
 * chacune des séances produites, et il faut savoir lesquelles.
 */
export async function createSeances(rows: TNewSeance[]): Promise<string[]> {
  if (rows.length === 0) return [];

  try {
    const created = await db.insert(schema.seance).values(rows).returning({ id: schema.seance.id });

    return created.map((row) => row.id);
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

/**
 * Qui assure chacune de ces séances.
 *
 * Rendue indexée par séance parce que c'est ainsi qu'on la consomme, et lue en
 * une fois pour toute une fenêtre : une requête par séance ferait quelques
 * centaines d'allers-retours pour dessiner une semaine.
 */
export async function listTeachersOfSeances(
  seanceIds: string[]
): Promise<Map<string, { profileId: string; name: string }[]>> {
  if (seanceIds.length === 0) return new Map();

  try {
    const rows = await db
      .select({
        seanceId: schema.seanceTeacher.seanceId,
        profileId: schema.seanceTeacher.profileId,
        name: schema.profile.fullname
      })
      .from(schema.seanceTeacher)
      .innerJoin(schema.profile, eq(schema.profile.id, schema.seanceTeacher.profileId))
      .where(inArray(schema.seanceTeacher.seanceId, seanceIds))
      .orderBy(asc(schema.profile.fullname));

    const bySeance = new Map<string, { profileId: string; name: string }[]>();

    for (const row of rows) {
      const known = bySeance.get(row.seanceId) ?? [];
      known.push({ profileId: row.profileId, name: row.name });
      bySeance.set(row.seanceId, known);
    }

    return bySeance;
  } catch (error) {
    console.error('listTeachersOfSeances error:', error);
    throw new Error('Failed to read who teaches these séances');
  }
}

/** Remplace l'équipe d'une séance — l'ensemble entier, jamais une différence. */
export async function setSeanceTeachers(seanceId: string, profileIds: string[]): Promise<void> {
  try {
    await db.transaction(async (tx) => {
      await tx.delete(schema.seanceTeacher).where(eq(schema.seanceTeacher.seanceId, seanceId));

      if (profileIds.length === 0) return;

      await tx.insert(schema.seanceTeacher).values(profileIds.map((profileId) => ({ seanceId, profileId })));
    });
  } catch (error) {
    console.error('setSeanceTeachers error:', error);
    throw new Error('Failed to set who teaches this séance');
  }
}

/** Pose la même équipe sur toutes les séances d'une matérialisation, en une écriture. */
export async function addSeanceTeachers(rows: { seanceId: string; profileId: string }[]): Promise<number> {
  if (rows.length === 0) return 0;

  try {
    const created = await db
      .insert(schema.seanceTeacher)
      .values(rows)
      .onConflictDoNothing()
      .returning({ id: schema.seanceTeacher.id });

    return created.length;
  } catch (error) {
    console.error('addSeanceTeachers error:', error);
    throw new Error('Failed to staff the séances');
  }
}
