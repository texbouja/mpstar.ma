import {
  addCohortMember,
  getCohortById,
  getCohortMemberByProfileId,
  getCohortMembers,
  getExistingCohortMembers,
  listClassesByOrg,
  removeCohortMember,
  type ClassRow
} from '@cio/db/queries/cohort';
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
