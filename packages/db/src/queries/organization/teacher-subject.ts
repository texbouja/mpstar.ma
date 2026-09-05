import type { TTeacherSubject } from '@db/types';
import { and, asc, eq, inArray } from 'drizzle-orm';

import * as schema from '@db/schema';
import { db } from '@db/drizzle';

/**
 * What each member of the teaching team teaches.
 *
 * The discipline, not the timetable: this says « il enseigne les mathématiques »,
 * where `class_teacher` will say « il enseigne les mathématiques en MPSI 1 ».
 */

/** One teacher's disciplines, as the team screen shows them. */
export interface TeacherSubjectRow {
  profileId: string;
  subjectId: string;
  subjectName: string;
  subjectShortName: string;
}

/** Every teaching assignment of an organization, for the whole team at once. */
export async function listTeacherSubjects(organizationId: string): Promise<TeacherSubjectRow[]> {
  try {
    return await db
      .select({
        profileId: schema.teacherSubject.profileId,
        subjectId: schema.subject.id,
        subjectName: schema.subject.name,
        subjectShortName: schema.subject.shortName
      })
      .from(schema.teacherSubject)
      .innerJoin(schema.subject, eq(schema.subject.id, schema.teacherSubject.subjectId))
      .where(eq(schema.teacherSubject.organizationId, organizationId))
      .orderBy(asc(schema.subject.position), asc(schema.subject.name));
  } catch (error) {
    console.error('listTeacherSubjects error:', error);
    throw new Error('Failed to list what the team teaches');
  }
}

/**
 * Replaces what one teacher teaches.
 *
 * A whole set rather than an add-and-remove pair: the screen shows the complete
 * list and sends the complete list, so the two can never disagree about what was
 * unticked.
 */
export async function setTeacherSubjects(
  organizationId: string,
  profileId: string,
  subjectIds: string[]
): Promise<void> {
  try {
    await db.transaction(async (tx) => {
      await tx
        .delete(schema.teacherSubject)
        .where(
          and(eq(schema.teacherSubject.organizationId, organizationId), eq(schema.teacherSubject.profileId, profileId))
        );

      if (subjectIds.length === 0) return;

      await tx
        .insert(schema.teacherSubject)
        .values(subjectIds.map((subjectId) => ({ organizationId, profileId, subjectId })));
    });
  } catch (error) {
    console.error('setTeacherSubjects error:', error);
    throw new Error('Failed to record what this teacher teaches');
  }
}

/** The subjects of one teacher — used when a screen opens on a single person. */
export async function listSubjectsOfTeacher(organizationId: string, profileId: string): Promise<TTeacherSubject[]> {
  try {
    return await db
      .select()
      .from(schema.teacherSubject)
      .where(
        and(eq(schema.teacherSubject.organizationId, organizationId), eq(schema.teacherSubject.profileId, profileId))
      );
  } catch (error) {
    console.error('listSubjectsOfTeacher error:', error);
    throw new Error('Failed to read what this teacher teaches');
  }
}

/** Refuses a subject that is not this organization's — the same guard as everywhere else. */
export async function countSubjectsInOrg(organizationId: string, subjectIds: string[]): Promise<number> {
  if (subjectIds.length === 0) return 0;

  try {
    const rows = await db
      .select({ id: schema.subject.id })
      .from(schema.subject)
      .where(and(eq(schema.subject.organizationId, organizationId), inArray(schema.subject.id, subjectIds)));

    return rows.length;
  } catch (error) {
    console.error('countSubjectsInOrg error:', error);
    throw new Error('Failed to check the subjects');
  }
}
