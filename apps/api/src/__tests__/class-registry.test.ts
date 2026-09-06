import { beforeEach, describe, expect, it, vi } from 'vitest';

import { CAPABILITY, ROLE, hasCapability } from '@cio/utils/constants';
import {
  addCohortMember,
  assignClassTeacher,
  getCohortById,
  getCohortMemberByProfileId,
  getCohortMembers,
  getExistingCohortMembers,
  listClassTeachers,
  listClassesByOrg,
  listTeachingProfiles,
  removeCohortMember,
  removeClassTeacher
} from '@cio/db/queries/cohort';
import { getSubjectById } from '@cio/db/queries/assessment';
import { getOrgMembersByProfileIds } from '@cio/db/queries/organization';
import {
  addClassStudentsService,
  assignClassTeacherService,
  getClassService,
  removeClassStudentService,
  removeClassTeacherService
} from '@api/services/cohort/class';
import type { TCohort } from '@cio/db/queries/cohort';

// A class is a cohort **bearing a niveau**, and this file exists to fail the day
// that stops being true. The rule is not decoration: `class:manage` laid over
// `cohort` in general would hand the scolarité the certification batches too —
// the mistake made and undone on 3 September 2026
// (prd/espace-de-cours/plan-execution.md § F.1 corrigé).

vi.mock('@cio/db/queries/cohort', () => ({
  listClassesByOrg: vi.fn(),
  getCohortById: vi.fn(),
  getCohortMembers: vi.fn(),
  getCohortMemberByProfileId: vi.fn(),
  getExistingCohortMembers: vi.fn(),
  addCohortMember: vi.fn(),
  removeCohortMember: vi.fn(),
  listClassTeachers: vi.fn(),
  assignClassTeacher: vi.fn(),
  removeClassTeacher: vi.fn(),
  listTeachingProfiles: vi.fn()
}));

vi.mock('@cio/db/queries/assessment', () => ({
  getSubjectById: vi.fn()
}));

vi.mock('@cio/db/queries/organization', () => ({
  getOrgMembersByProfileIds: vi.fn()
}));

const mockedListClassesByOrg = vi.mocked(listClassesByOrg);
const mockedGetCohortById = vi.mocked(getCohortById);
const mockedGetCohortMembers = vi.mocked(getCohortMembers);
const mockedGetCohortMemberByProfileId = vi.mocked(getCohortMemberByProfileId);
const mockedGetExistingCohortMembers = vi.mocked(getExistingCohortMembers);
const mockedAddCohortMember = vi.mocked(addCohortMember);
const mockedRemoveCohortMember = vi.mocked(removeCohortMember);
const mockedGetOrgMembersByProfileIds = vi.mocked(getOrgMembersByProfileIds);
const mockedListClassTeachers = vi.mocked(listClassTeachers);
const mockedAssignClassTeacher = vi.mocked(assignClassTeacher);
const mockedRemoveClassTeacher = vi.mocked(removeClassTeacher);
const mockedListTeachingProfiles = vi.mocked(listTeachingProfiles);
const mockedGetSubjectById = vi.mocked(getSubjectById);

const ORG = 'org-1';
const CLASS_ID = 'cohort-1';

function buildCohort(overrides: Partial<TCohort> = {}): TCohort {
  return {
    id: CLASS_ID,
    organizationId: ORG,
    name: 'MPSI 1',
    niveau: 'MPSI',
    description: null,
    coverImage: null,
    status: 'ACTIVE',
    createdAt: '2026-09-01T00:00:00.000Z',
    updatedAt: null,
    ...overrides
  } as TCohort;
}

function buildMemberRow(profileId: string, roleId: number = ROLE.STUDENT) {
  return {
    id: `member-${profileId}`,
    cohortId: CLASS_ID,
    profileId,
    roleId,
    createdAt: '2026-09-01T00:00:00.000Z',
    updatedAt: null,
    profile: {
      id: profileId,
      fullname: `Student ${profileId}`,
      username: profileId,
      avatarUrl: null,
      email: `${profileId}@example.com`
    }
  } as unknown as Awaited<ReturnType<typeof getCohortMembers>>[number];
}

beforeEach(() => {
  vi.clearAllMocks();
  mockedGetCohortMembers.mockResolvedValue([]);
  mockedGetExistingCohortMembers.mockResolvedValue(new Set());
  mockedListClassesByOrg.mockResolvedValue([]);
  mockedListClassTeachers.mockResolvedValue([]);
  mockedListTeachingProfiles.mockResolvedValue([]);
});

describe('a class is a cohort bearing a niveau', () => {
  it('refuses a cohort without a niveau, as not found', async () => {
    mockedGetCohortById.mockResolvedValue(buildCohort({ niveau: null }));

    await expect(getClassService(CLASS_ID, ORG)).rejects.toMatchObject({
      code: 'CLASS_NOT_FOUND',
      statusCode: 404
    });
  });

  it('refuses a class of another organization, as not found rather than forbidden', async () => {
    mockedGetCohortById.mockResolvedValue(buildCohort({ organizationId: 'org-2' }));

    await expect(getClassService(CLASS_ID, ORG)).rejects.toMatchObject({
      code: 'CLASS_NOT_FOUND',
      statusCode: 404
    });
  });

  it('reads only the students, and names them', async () => {
    mockedGetCohortById.mockResolvedValue(buildCohort());
    mockedGetCohortMembers.mockResolvedValue([
      buildMemberRow('zoe'),
      buildMemberRow('amine'),
      buildMemberRow('tutor-1', ROLE.TUTOR)
    ]);

    const found = await getClassService(CLASS_ID, ORG);

    expect(found.students.map((student) => student.profileId)).toEqual(['amine', 'zoe']);
  });
});

describe('seating students', () => {
  it('refuses a profile that is not in the organization, and seats nobody', async () => {
    mockedGetCohortById.mockResolvedValue(buildCohort());
    mockedGetOrgMembersByProfileIds.mockResolvedValue([
      { profileId: 'amine', email: 'amine@example.com', roleId: ROLE.STUDENT }
    ]);

    await expect(addClassStudentsService(CLASS_ID, ORG, ['amine', 'outsider'])).rejects.toMatchObject({
      code: 'CLASS_STUDENT_NOT_IN_ORG',
      statusCode: 400
    });

    expect(mockedAddCohortMember).not.toHaveBeenCalled();
  });

  it('skips the students already seated, so replaying the same list adds nothing', async () => {
    mockedGetCohortById.mockResolvedValue(buildCohort());
    mockedGetOrgMembersByProfileIds.mockResolvedValue([
      { profileId: 'amine', email: 'amine@example.com', roleId: ROLE.STUDENT },
      { profileId: 'zoe', email: 'zoe@example.com', roleId: ROLE.STUDENT }
    ]);
    mockedGetExistingCohortMembers.mockResolvedValue(new Set([`${CLASS_ID}:amine`]));

    await addClassStudentsService(CLASS_ID, ORG, ['amine', 'zoe']);

    expect(mockedAddCohortMember).toHaveBeenCalledTimes(1);
    expect(mockedAddCohortMember).toHaveBeenCalledWith({
      cohortId: CLASS_ID,
      profileId: 'zoe',
      roleId: ROLE.STUDENT
    });
  });

  it('refuses to seat anyone in a cohort that is not a class', async () => {
    mockedGetCohortById.mockResolvedValue(buildCohort({ niveau: null }));

    await expect(addClassStudentsService(CLASS_ID, ORG, ['amine'])).rejects.toMatchObject({
      code: 'CLASS_NOT_FOUND'
    });

    expect(mockedGetOrgMembersByProfileIds).not.toHaveBeenCalled();
  });
});

describe('removing a student', () => {
  it('removes the class membership and nothing else', async () => {
    mockedGetCohortById.mockResolvedValue(buildCohort());
    mockedGetCohortMemberByProfileId.mockResolvedValue({ id: 'member-amine' } as never);

    await removeClassStudentService(CLASS_ID, ORG, 'amine');

    expect(mockedRemoveCohortMember).toHaveBeenCalledTimes(1);
    expect(mockedRemoveCohortMember).toHaveBeenCalledWith('member-amine');
  });

  it('answers not found when the student does not sit in this class', async () => {
    mockedGetCohortById.mockResolvedValue(buildCohort());
    mockedGetCohortMemberByProfileId.mockResolvedValue(null);

    await expect(removeClassStudentService(CLASS_ID, ORG, 'amine')).rejects.toMatchObject({
      code: 'COHORT_MEMBER_NOT_FOUND',
      statusCode: 404
    });

    expect(mockedRemoveCohortMember).not.toHaveBeenCalled();
  });
});

describe('who holds the classes', () => {
  it('gives them to ADMIN and STAFF, and to nobody else', () => {
    expect(hasCapability(ROLE.ADMIN, CAPABILITY.CLASS_MANAGE)).toBe(true);
    expect(hasCapability(ROLE.STAFF, CAPABILITY.CLASS_MANAGE)).toBe(true);
    // A TUTOR holds the cohorts themselves, which is a wider and different
    // right: the classes entry is the scolarité's, not the teaching team's.
    expect(hasCapability(ROLE.TUTOR, CAPABILITY.CLASS_MANAGE)).toBe(false);
    expect(hasCapability(ROLE.STUDENT, CAPABILITY.CLASS_MANAGE)).toBe(false);
  });
});

// Staffing a class is what gives « ses classes » a meaning for a teacher, so it
// is guarded on its own and refuses anyone who does not teach.
describe('staffing a class', () => {
  const SUBJECT = { id: 'subject-1', organizationId: ORG } as never;
  const TEACHER = { profileId: 'tutor-1', name: 'Prof', email: 'prof@example.com', subjectIds: [] };

  it('refuses a subject of another organization, as not found', async () => {
    mockedGetCohortById.mockResolvedValue(buildCohort());
    mockedGetSubjectById.mockResolvedValue({ id: 'subject-1', organizationId: 'org-2' } as never);

    await expect(
      assignClassTeacherService(CLASS_ID, ORG, { subjectId: 'subject-1', profileId: 'tutor-1' })
    ).rejects.toMatchObject({ code: 'SUBJECT_NOT_FOUND', statusCode: 404 });

    expect(mockedAssignClassTeacher).not.toHaveBeenCalled();
  });

  it('refuses someone who is not on the teaching team', async () => {
    mockedGetCohortById.mockResolvedValue(buildCohort());
    mockedGetSubjectById.mockResolvedValue(SUBJECT);
    mockedListTeachingProfiles.mockResolvedValue([TEACHER]);

    await expect(
      assignClassTeacherService(CLASS_ID, ORG, { subjectId: 'subject-1', profileId: 'staff-1' })
    ).rejects.toMatchObject({ code: 'CLASS_TEACHER_NOT_IN_TEAM', statusCode: 400 });

    expect(mockedAssignClassTeacher).not.toHaveBeenCalled();
  });

  it('seats a teacher of the team for one subject', async () => {
    mockedGetCohortById.mockResolvedValue(buildCohort());
    mockedGetSubjectById.mockResolvedValue(SUBJECT);
    mockedListTeachingProfiles.mockResolvedValue([TEACHER]);

    await assignClassTeacherService(CLASS_ID, ORG, { subjectId: 'subject-1', profileId: 'tutor-1' });

    expect(mockedAssignClassTeacher).toHaveBeenCalledWith({
      cohortId: CLASS_ID,
      subjectId: 'subject-1',
      profileId: 'tutor-1'
    });
  });

  it('refuses to staff a cohort that is not a class', async () => {
    mockedGetCohortById.mockResolvedValue(buildCohort({ niveau: null }));

    await expect(
      assignClassTeacherService(CLASS_ID, ORG, { subjectId: 'subject-1', profileId: 'tutor-1' })
    ).rejects.toMatchObject({ code: 'CLASS_NOT_FOUND' });

    expect(mockedGetSubjectById).not.toHaveBeenCalled();
  });

  it("answers not found when the assignment is not this class's", async () => {
    mockedGetCohortById.mockResolvedValue(buildCohort());
    mockedRemoveClassTeacher.mockResolvedValue(false);

    await expect(removeClassTeacherService(CLASS_ID, ORG, 'assignment-1')).rejects.toMatchObject({
      code: 'CLASS_TEACHER_NOT_FOUND',
      statusCode: 404
    });
  });

  it('is held by the scolarité, never by the teacher it seats', () => {
    expect(hasCapability(ROLE.ADMIN, CAPABILITY.CLASS_TEACHER_ASSIGN)).toBe(true);
    expect(hasCapability(ROLE.STAFF, CAPABILITY.CLASS_TEACHER_ASSIGN)).toBe(true);
    expect(hasCapability(ROLE.TUTOR, CAPABILITY.CLASS_TEACHER_ASSIGN)).toBe(false);
    expect(hasCapability(ROLE.STUDENT, CAPABILITY.CLASS_TEACHER_ASSIGN)).toBe(false);
  });
});
