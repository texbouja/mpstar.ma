import type { TCreateSeance, TDuplicateWeek, TTimetableQuery, TUpdateSeance } from '@cio/utils/validation/timetable';
import {
  type SeanceRow,
  createSeance,
  createSeances,
  deleteSeance,
  getSeanceInOrg,
  listSeancesInWindow,
  updateSeance
} from '@cio/db/queries/timetable';
import {
  getCohortById,
  listCohortIdsForMember,
  listCohortIdsForTeacher,
  listTeachingProfiles
} from '@cio/db/queries/cohort';
import { getSubjectById } from '@cio/db/queries/assessment';
import { CAPABILITY, hasCapability } from '@cio/utils/constants';
import type { TSeance } from '@cio/db/types';

import { AppError, ErrorCodes } from '@api/utils/errors';

/**
 * The timetable service. Composes the séance queries, applies the scolarité's
 * rules, and raises AppError.
 *
 * No conflict detection in this lot — neither a room booked twice nor a teacher
 * in two places. Saying « conflit » while rooms are free text would be a promise
 * of reliability the data cannot keep (§ 5.4).
 */

/** Who is reading the timetable, and therefore how much of it he sees. */
export interface TimetableViewer {
  profileId: string;
  roleId: number | undefined;
}

const WEEK_IN_MS = 7 * 24 * 60 * 60 * 1000;

/**
 * A séance opens **a class** — a cohort bearing a niveau — and never a plain
 * grouping. The same rule as the class registry, and the same 404: a caller must
 * not learn that a cohort he may not touch exists.
 */
async function requireClassInOrg(cohortId: string, organizationId: string) {
  const cohort = await getCohortById(cohortId);

  if (!cohort || cohort.organizationId !== organizationId || !cohort.niveau) {
    throw new AppError('Class not found', ErrorCodes.CLASS_NOT_FOUND, 404, 'cohortId');
  }

  return cohort;
}

async function requireSubjectInOrg(subjectId: string, organizationId: string) {
  const subject = await getSubjectById(subjectId);

  if (!subject || subject.organizationId !== organizationId) {
    throw new AppError('Subject not found', ErrorCodes.SUBJECT_NOT_FOUND, 404, 'subjectId');
  }

  return subject;
}

/**
 * Only the teaching team stands in front of a class. `null` is allowed and
 * frequent: a slot is often laid down before anyone is put on it.
 */
async function requireTeacherOnTeam(teacherProfileId: string | null | undefined, organizationId: string) {
  if (!teacherProfileId) return;

  const team = await listTeachingProfiles(organizationId);
  const isOnTheTeam = team.some((member) => member.profileId === teacherProfileId);

  if (!isOnTheTeam) {
    throw new AppError(
      'This person is not on the teaching team',
      ErrorCodes.CLASS_TEACHER_NOT_IN_TEAM,
      400,
      'teacherProfileId'
    );
  }
}

async function requireSeanceInOrg(seanceId: string, organizationId: string): Promise<TSeance> {
  const seance = await getSeanceInOrg(seanceId, organizationId);
  if (!seance) {
    throw new AppError('Séance not found', ErrorCodes.SEANCE_NOT_FOUND, 404);
  }

  return seance;
}

/**
 * Reads a window of the timetable.
 *
 * **Reading asks for no capability, only for a portée** (§ 5.3). Whoever lays
 * the timetable down reads all of it; anyone else reads the classes he belongs
 * to or holds — plus, whatever his classes, the séances he is standing in front
 * of. That last union matters: a colleague standing in for one hour is not a
 * member of that class, and the hour is still his.
 */
export async function listTimetableService(
  organizationId: string,
  query: TTimetableQuery,
  viewer: TimetableViewer
): Promise<SeanceRow[]> {
  const readsEverything = hasCapability(viewer.roleId, CAPABILITY.TIMETABLE_WRITE);

  if (readsEverything) {
    return listSeancesInWindow({
      organizationId,
      from: query.from,
      to: query.to,
      cohortIds: query.cohortId ? [query.cohortId] : undefined,
      teacherProfileId: query.teacherProfileId
    });
  }

  const [heldClasses, memberships] = await Promise.all([
    listCohortIdsForTeacher(viewer.profileId, organizationId),
    listCohortIdsForMember(viewer.profileId, organizationId)
  ]);

  const visibleCohortIds = new Set([...heldClasses, ...memberships]);
  const askedFor = query.cohortId;

  // A class he neither holds nor belongs to is not refused, it is narrowed: he
  // is answered the hours **he** stands in front of there, and nothing else. A
  // colleague standing in for one hour is exactly that case, and a 404 would
  // both hide his own hour and tell him the class exists.
  if (askedFor && !visibleCohortIds.has(askedFor)) {
    return listSeancesInWindow({
      organizationId,
      from: query.from,
      to: query.to,
      cohortIds: [askedFor],
      teacherProfileId: viewer.profileId
    });
  }

  const [ofHisClasses, ofHisOwn] = await Promise.all([
    listSeancesInWindow({
      organizationId,
      from: query.from,
      to: query.to,
      cohortIds: askedFor ? [askedFor] : [...visibleCohortIds],
      teacherProfileId: query.teacherProfileId
    }),
    listSeancesInWindow({
      organizationId,
      from: query.from,
      to: query.to,
      cohortIds: askedFor ? [askedFor] : undefined,
      teacherProfileId: viewer.profileId
    })
  ]);

  const byId = new Map(ofHisClasses.map((seance) => [seance.id, seance]));
  for (const seance of ofHisOwn) {
    byId.set(seance.id, seance);
  }

  return [...byId.values()].sort((first, second) => first.startsAt.localeCompare(second.startsAt));
}

export async function createSeanceService(
  organizationId: string,
  profileId: string,
  data: TCreateSeance
): Promise<TSeance> {
  await requireClassInOrg(data.cohortId, organizationId);
  await requireSubjectInOrg(data.subjectId, organizationId);
  await requireTeacherOnTeam(data.teacherProfileId, organizationId);

  const created = await createSeance({
    organizationId,
    cohortId: data.cohortId,
    subjectId: data.subjectId,
    teacherProfileId: data.teacherProfileId,
    room: data.room,
    startsAt: data.startsAt,
    endsAt: data.endsAt,
    createdByProfileId: profileId
  });

  if (!created) {
    throw new AppError('Failed to create the séance', ErrorCodes.SEANCE_CREATE_FAILED, 500);
  }

  return created;
}

export async function updateSeanceService(
  seanceId: string,
  organizationId: string,
  data: TUpdateSeance
): Promise<TSeance> {
  await requireSeanceInOrg(seanceId, organizationId);

  if (data.cohortId !== undefined) await requireClassInOrg(data.cohortId, organizationId);
  if (data.subjectId !== undefined) await requireSubjectInOrg(data.subjectId, organizationId);
  if (data.teacherProfileId !== undefined) await requireTeacherOnTeam(data.teacherProfileId, organizationId);

  const updated = await updateSeance(seanceId, {
    ...(data.cohortId !== undefined ? { cohortId: data.cohortId } : {}),
    ...(data.subjectId !== undefined ? { subjectId: data.subjectId } : {}),
    ...(data.teacherProfileId !== undefined ? { teacherProfileId: data.teacherProfileId } : {}),
    ...(data.room !== undefined ? { room: data.room } : {}),
    startsAt: data.startsAt,
    endsAt: data.endsAt
  });

  if (!updated) {
    throw new AppError('Failed to update the séance', ErrorCodes.SEANCE_UPDATE_FAILED, 500);
  }

  return updated;
}

export async function deleteSeanceService(seanceId: string, organizationId: string): Promise<TSeance> {
  const seance = await requireSeanceInOrg(seanceId, organizationId);

  const removed = await deleteSeance(seanceId);
  if (!removed) {
    throw new AppError('Failed to delete the séance', ErrorCodes.SEANCE_DELETE_FAILED, 500);
  }

  return seance;
}

/** The Monday 00:00 UTC of the week an instant falls in. */
function mondayOf(instant: string): Date {
  const date = new Date(instant);
  const day = date.getUTCDay();
  const daysSinceMonday = (day + 6) % 7;

  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate() - daysSinceMonday));
}

/**
 * « Dupliquer cette semaine sur la période » — the whole of the recurrence
 * story, and it is an action, not a rule.
 *
 * It reads the séances of one week for one class and writes copies shifted by
 * whole weeks, up to and including the last week that starts on or before
 * `until`. What exists afterwards is rows: each of them moves or is cancelled on
 * its own, and no exception has to be modelled (§ 5.1).
 *
 * Weeks are cut at Monday 00:00 **UTC**. The school sits in a single timezone
 * one hour off UTC, so no séance of a working day changes week; a school
 * straddling several would need the org's timezone here, and it does not exist
 * yet.
 */
export async function duplicateWeekService(
  organizationId: string,
  profileId: string,
  data: TDuplicateWeek
): Promise<{ created: number; weeks: number }> {
  await requireClassInOrg(data.cohortId, organizationId);

  const weekStart = mondayOf(data.weekOf);
  const nextWeek = new Date(weekStart.getTime() + WEEK_IN_MS);

  const source = await listSeancesInWindow({
    organizationId,
    from: weekStart.toISOString(),
    to: nextWeek.toISOString(),
    cohortIds: [data.cohortId]
  });

  if (source.length === 0) {
    throw new AppError('This week holds no séance to duplicate', ErrorCodes.SEANCE_WEEK_EMPTY, 400, 'weekOf');
  }

  const lastCovered = new Date(data.until).getTime();
  const rows = [];

  for (let week = 1; ; week += 1) {
    const shift = week * WEEK_IN_MS;
    if (weekStart.getTime() + shift > lastCovered) break;

    for (const seance of source) {
      rows.push({
        organizationId,
        cohortId: seance.cohortId,
        subjectId: seance.subjectId,
        teacherProfileId: seance.teacherProfileId,
        room: seance.room,
        startsAt: new Date(new Date(seance.startsAt).getTime() + shift).toISOString(),
        endsAt: new Date(new Date(seance.endsAt).getTime() + shift).toISOString(),
        createdByProfileId: profileId
      });
    }
  }

  const created = await createSeances(rows);

  return { created, weeks: rows.length / source.length };
}
