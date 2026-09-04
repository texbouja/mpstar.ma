import {
  addCohortMember,
  assignClassTeacher,
  type ClassTeacherRow,
  listClassTeachers,
  listTeachingProfiles,
  removeClassTeacher,
  type TeachingProfileRow,
  getCohortById,
  getCohortMemberByProfileId,
  getCohortMembers,
  getExistingCohortMembers,
  listClassesByOrg,
  removeCohortMember,
  type ClassRow
} from '@cio/db/queries/cohort';
import { getSubjectById } from '@cio/db/queries/assessment';
import { getOrgMembersByProfileIds } from '@cio/db/queries/organization';
import { ROLE } from '@cio/utils/constants';

import { AppError, ErrorCodes } from '@api/utils/errors';

/**
 * The classes of an organization — the scolarité's own object.
 *
 * A class is a cohort **bearing a niveau**, and this service refuses every other
 * cohort. That is the whole reason it exists rather than a capability laid over
 * the cohort routes: `class:manage` on `cohort` in general would have handed the
 * scolarité the certification batches too (prd/espace-de-cours/plan-execution.md
 * § F.1 corrigé).
 *
 * What it deliberately does **not** carry: creating or deleting a class, naming
 * who teaches it, attaching a course to it, its newsfeed and its goals. Those
 * stay with the teaching team.
 */

/** One student of a class, as the roster shows them. */
export interface ClassStudent {
  profileId: string;
  name: string;
  email: string | null;
  avatarUrl: string | null;
}

/** A class and the students seated in it — the single shape the screen reads. */
export interface ClassDetail {
  id: string;
  name: string;
  niveau: string;
  students: ClassStudent[];
}

/**
 * A cohort of another organization is a 404, and so is a cohort without a
 * niveau: it is not a class, and the caller must not learn whether it exists.
 */
async function requireClass(cohortId: string, organizationId: string) {
  const cohort = await getCohortById(cohortId);

  if (!cohort || cohort.organizationId !== organizationId || !cohort.niveau) {
    throw new AppError('Class not found', ErrorCodes.CLASS_NOT_FOUND, 404);
  }

  return cohort;
}

async function readStudents(cohortId: string): Promise<ClassStudent[]> {
  const members = await getCohortMembers(cohortId);

  return members
    .filter((member) => member.roleId === ROLE.STUDENT && member.profile !== null)
    .map((member) => ({
      profileId: member.profile!.id,
      name: member.profile!.fullname ?? member.profile!.username ?? '',
      email: member.profile!.email,
      avatarUrl: member.profile!.avatarUrl
    }))
    .sort((first, second) => first.name.localeCompare(second.name, 'fr'));
}

export async function listClassesService(organizationId: string): Promise<ClassRow[]> {
  return listClassesByOrg(organizationId);
}

export async function getClassService(cohortId: string, organizationId: string): Promise<ClassDetail> {
  const cohort = await requireClass(cohortId, organizationId);
  const students = await readStudents(cohortId);

  return { id: cohort.id, name: cohort.name, niveau: cohort.niveau!, students };
}

/**
 * Seats students in a class, and answers with the roster as it now stands.
 *
 * Already-seated students are skipped rather than refused: the gesture is "these
 * are the students of this class", and replaying it must not fail on the ones
 * already there. A profile outside the organization's audience **is** refused —
 * a class is not a way into the organization.
 */
export async function addClassStudentsService(
  cohortId: string,
  organizationId: string,
  profileIds: string[]
): Promise<ClassDetail> {
  const cohort = await requireClass(cohortId, organizationId);

  const orgMembers = await getOrgMembersByProfileIds(organizationId, profileIds);
  const knownProfileIds = new Set(orgMembers.map((member) => member.profileId));
  const outsider = profileIds.find((profileId) => !knownProfileIds.has(profileId));

  if (outsider) {
    throw new AppError('This student is not in the organization', ErrorCodes.CLASS_STUDENT_NOT_IN_ORG, 400);
  }

  const seated = await getExistingCohortMembers(profileIds.map((profileId) => ({ cohortId, profileId })));
  const toSeat = profileIds.filter((profileId) => !seated.has(`${cohortId}:${profileId}`));

  for (const profileId of toSeat) {
    await addCohortMember({ cohortId, profileId, roleId: ROLE.STUDENT });
  }

  const students = await readStudents(cohortId);

  return { id: cohort.id, name: cohort.name, niveau: cohort.niveau!, students };
}

/**
 * Takes a student out of a class. Nothing else is deleted: their marks, their
 * profile and their place in the organization are untouched — leaving a class is
 * not leaving the school.
 */
export async function removeClassStudentService(
  cohortId: string,
  organizationId: string,
  profileId: string
): Promise<ClassDetail> {
  const cohort = await requireClass(cohortId, organizationId);

  const member = await getCohortMemberByProfileId(cohortId, profileId);
  if (!member) {
    throw new AppError('Student not found in this class', ErrorCodes.COHORT_MEMBER_NOT_FOUND, 404);
  }

  await removeCohortMember(member.id);

  const students = await readStudents(cohortId);

  return { id: cohort.id, name: cohort.name, niveau: cohort.niveau!, students };
}

/**
 * Who teaches this class, and for what. Reading the assignments is part of
 * reading the class, so it stays on `class:manage`; writing them asks for
 * `class:teacher:assign` at the route.
 */
export async function listClassTeachersService(cohortId: string, organizationId: string): Promise<ClassTeacherRow[]> {
  await requireClass(cohortId, organizationId);

  return listClassTeachers(cohortId);
}

/**
 * Seats a teacher in front of a class for one subject, and answers with the
 * staffing as it now stands.
 *
 * Two refusals, and they are the same refusal as for a student: a subject of
 * another organization, and a profile that is not of the teaching team, are
 * both 400 — staffing a class is not a way into the organization, and a STAFF
 * or a student never teaches. Replaying an assignment is not an error.
 */
export async function assignClassTeacherService(
  cohortId: string,
  organizationId: string,
  data: { subjectId: string; profileId: string }
): Promise<ClassTeacherRow[]> {
  await requireClass(cohortId, organizationId);

  const subject = await getSubjectById(data.subjectId);
  if (!subject || subject.organizationId !== organizationId) {
    throw new AppError('Subject not found', ErrorCodes.SUBJECT_NOT_FOUND, 404);
  }

  const teachers = await listTeachingProfiles(organizationId);
  const isOnTheTeam = teachers.some((teacher) => teacher.profileId === data.profileId);

  if (!isOnTheTeam) {
    throw new AppError('This person is not on the teaching team', ErrorCodes.CLASS_TEACHER_NOT_IN_TEAM, 400);
  }

  await assignClassTeacher({ cohortId, subjectId: data.subjectId, profileId: data.profileId });

  return listClassTeachers(cohortId);
}

/**
 * Removes one assignment. The teacher keeps everything else — their account,
 * their other classes, and the marks they have read.
 */
export async function removeClassTeacherService(
  cohortId: string,
  organizationId: string,
  assignmentId: string
): Promise<ClassTeacherRow[]> {
  await requireClass(cohortId, organizationId);

  const removed = await removeClassTeacher(assignmentId, cohortId);
  if (!removed) {
    throw new AppError('Assignment not found in this class', ErrorCodes.CLASS_TEACHER_NOT_FOUND, 404);
  }

  return listClassTeachers(cohortId);
}

/** The people the picker offers: the ADMIN and TUTOR members of the organization. */
export async function listTeachingProfilesService(organizationId: string): Promise<TeachingProfileRow[]> {
  return listTeachingProfiles(organizationId);
}
