import { and, asc, eq, inArray, sql } from 'drizzle-orm';

import * as schema from '@db/schema';
import { ROLE } from '@cio/utils/constants';
import { db } from '@db/drizzle';

/**
 * Query layer for `class_teacher` — who teaches what, in which class.
 *
 * Pure functions, no validation, no business rules; every `catch` logs the
 * function name and rethrows.
 */

/** One teaching assignment, with what the screen shows of it. */
export interface ClassTeacherRow {
  id: string;
  cohortId: string;
  subjectId: string;
  subjectName: string;
  profileId: string;
  teacherName: string;
  teacherEmail: string | null;
}

export async function listClassTeachers(cohortId: string): Promise<ClassTeacherRow[]> {
  try {
    const rows = await db
      .select({
        id: schema.classTeacher.id,
        cohortId: schema.classTeacher.cohortId,
        subjectId: schema.subject.id,
        subjectName: schema.subject.name,
        profileId: schema.profile.id,
        teacherName: schema.profile.fullname,
        teacherEmail: schema.profile.email
      })
      .from(schema.classTeacher)
      .innerJoin(schema.subject, eq(schema.subject.id, schema.classTeacher.subjectId))
      .innerJoin(schema.profile, eq(schema.profile.id, schema.classTeacher.profileId))
      .where(eq(schema.classTeacher.cohortId, cohortId))
      .orderBy(asc(schema.subject.position), asc(schema.subject.name));

    return rows.map((row) => ({ ...row, teacherName: row.teacherName ?? '' }));
  } catch (error) {
    console.error('listClassTeachers error:', error);
    throw new Error('Failed to list the teachers of this class');
  }
}

/**
 * Seats a teacher in a class for one subject.
 *
 * Replaying the same triple is not an error: the row already says what the
 * caller asked for. `onConflictDoNothing` therefore returns nothing, and the
 * caller reads the list back rather than trusting a row count.
 */
export async function assignClassTeacher(data: {
  cohortId: string;
  subjectId: string;
  profileId: string;
}): Promise<void> {
  try {
    await db.insert(schema.classTeacher).values(data).onConflictDoNothing();
  } catch (error) {
    console.error('assignClassTeacher error:', error);
    throw new Error('Failed to assign the teacher to this class');
  }
}

/** Scoped delete: the assignment must belong to the class the caller named. */
export async function removeClassTeacher(assignmentId: string, cohortId: string): Promise<boolean> {
  try {
    const removed = await db
      .delete(schema.classTeacher)
      .where(and(eq(schema.classTeacher.id, assignmentId), eq(schema.classTeacher.cohortId, cohortId)))
      .returning({ id: schema.classTeacher.id });

    return removed.length > 0;
  } catch (error) {
    console.error('removeClassTeacher error:', error);
    throw new Error('Failed to remove the teacher from this class');
  }
}

/**
 * The classes a teacher holds in one organization — the whole of « ses
 * classes ».
 *
 * Deduplicated, because a teacher holding two subjects in the same class is two
 * rows and one class. Bounded by the organization: an assignment in another
 * tenant must not widen what he reads here.
 */
export async function listCohortIdsForTeacher(profileId: string, organizationId: string): Promise<string[]> {
  try {
    const rows = await db
      .selectDistinct({ cohortId: schema.classTeacher.cohortId })
      .from(schema.classTeacher)
      .innerJoin(schema.cohort, eq(schema.cohort.id, schema.classTeacher.cohortId))
      .where(and(eq(schema.classTeacher.profileId, profileId), eq(schema.cohort.organizationId, organizationId)));

    return rows.map((row) => row.cohortId);
  } catch (error) {
    console.error('listCohortIdsForTeacher error:', error);
    throw new Error('Failed to list the classes of this teacher');
  }
}

/** One member of the teaching team, as the assignment picker shows them. */
export interface TeachingProfileRow {
  profileId: string;
  name: string;
  email: string | null;
  /** Ce qu'il enseigne — de quoi ne proposer, sur une séance de maths, que les professeurs de maths. */
  subjectIds: string[];
}

/**
 * The people who can be seated in front of a class: the ADMIN and TUTOR members
 * of the organization.
 *
 * A dedicated read rather than `GET /organization/team`, which the scolarité
 * cannot call — STAFF does not pass `orgTeamMemberMiddleware` (invariant 2), and
 * that invariant is not worth bending for a picker.
 */
export async function listTeachingProfiles(organizationId: string): Promise<TeachingProfileRow[]> {
  try {
    const rows = await db
      .select({
        profileId: schema.profile.id,
        name: schema.profile.fullname,
        email: schema.profile.email,
        // Ce que chacun enseigne, agrégé plutôt que joint : une jointure aurait
        // rendu le professeur autant de fois qu'il a de matières, et le
        // sélecteur l'aurait proposé en double.
        subjectIds: sql<
          string[]
        >`coalesce(array_agg(${schema.teacherSubject.subjectId}) filter (where ${schema.teacherSubject.subjectId} is not null), '{}')`
      })
      .from(schema.organizationmember)
      .innerJoin(schema.profile, eq(schema.profile.id, schema.organizationmember.profileId))
      .leftJoin(
        schema.teacherSubject,
        and(
          eq(schema.teacherSubject.profileId, schema.profile.id),
          eq(schema.teacherSubject.organizationId, organizationId)
        )
      )
      .where(
        and(
          eq(schema.organizationmember.organizationId, organizationId),
          inArray(schema.organizationmember.roleId, [ROLE.ADMIN, ROLE.TUTOR])
        )
      )
      .groupBy(schema.profile.id, schema.profile.fullname, schema.profile.email)
      .orderBy(asc(schema.profile.fullname));

    return rows.map((row) => ({ ...row, name: row.name ?? '', subjectIds: row.subjectIds ?? [] }));
  } catch (error) {
    console.error('listTeachingProfiles error:', error);
    throw new Error('Failed to list the teaching team');
  }
}

/** Une affectation vue depuis l'enseignant : sa classe et sa matière. */
export interface TeacherClassRow {
  profileId: string;
  cohortId: string;
  cohortName: string;
  subjectId: string;
  subjectName: string;
  subjectShortName: string;
}

/**
 * Qui enseigne où, pour toute l'organisation — la vue inverse de
 * `listClassTeachers`.
 *
 * L'écran d'équipe montre une ligne par personne et doit y porter ses classes ;
 * interroger classe par classe ferait autant de requêtes qu'il y a de classes
 * pour dessiner une seule liste.
 */
export async function listTeacherClasses(organizationId: string): Promise<TeacherClassRow[]> {
  try {
    return await db
      .select({
        profileId: schema.classTeacher.profileId,
        cohortId: schema.cohort.id,
        cohortName: schema.cohort.name,
        subjectId: schema.subject.id,
        subjectName: schema.subject.name,
        subjectShortName: schema.subject.shortName
      })
      .from(schema.classTeacher)
      .innerJoin(schema.cohort, eq(schema.cohort.id, schema.classTeacher.cohortId))
      .innerJoin(schema.subject, eq(schema.subject.id, schema.classTeacher.subjectId))
      .where(eq(schema.cohort.organizationId, organizationId))
      .orderBy(asc(schema.cohort.name), asc(schema.subject.position));
  } catch (error) {
    console.error('listTeacherClasses error:', error);
    throw new Error('Failed to list what each teacher holds');
  }
}

/**
 * Réécrit ce qu'un enseignant tient, en entier.
 *
 * L'ensemble complet et non une différence : la fiche montre tout ce qu'il
 * tient et envoie tout ce qu'il tient, si bien que les deux ne peuvent pas se
 * contredire sur ce qui a été décoché.
 *
 * La suppression est bornée aux classes **de cette organisation** : le même
 * profil peut enseigner ailleurs, et un `DELETE` sur le seul `profile_id`
 * effacerait des affectations qui ne nous regardent pas.
 */
export async function setTeacherClasses(
  organizationId: string,
  profileId: string,
  pairs: { cohortId: string; subjectId: string }[]
): Promise<void> {
  try {
    await db.transaction(async (tx) => {
      const cohorts = await tx
        .select({ id: schema.cohort.id })
        .from(schema.cohort)
        .where(eq(schema.cohort.organizationId, organizationId));

      const cohortIds = cohorts.map((row) => row.id);

      if (cohortIds.length > 0) {
        await tx
          .delete(schema.classTeacher)
          .where(and(eq(schema.classTeacher.profileId, profileId), inArray(schema.classTeacher.cohortId, cohortIds)));
      }

      if (pairs.length === 0) return;

      await tx
        .insert(schema.classTeacher)
        .values(pairs.map((pair) => ({ ...pair, profileId })))
        .onConflictDoNothing();
    });
  } catch (error) {
    console.error('setTeacherClasses error:', error);
    throw new Error('Failed to set what this teacher holds');
  }
}

/** Les classes qu'un enseignant tient pour une matière — ce à quoi l'emploi du temps se conforme. */
export async function listCohortIdsForTeacherSubject(profileId: string, subjectId: string): Promise<string[]> {
  try {
    const rows = await db
      .select({ cohortId: schema.classTeacher.cohortId })
      .from(schema.classTeacher)
      .where(and(eq(schema.classTeacher.profileId, profileId), eq(schema.classTeacher.subjectId, subjectId)));

    return rows.map((row) => row.cohortId);
  } catch (error) {
    console.error('listCohortIdsForTeacherSubject error:', error);
    throw new Error('Failed to read what this teacher holds');
  }
}
