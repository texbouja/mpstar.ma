import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Context, Next } from 'hono';
import { CAPABILITY, ContentType, ROLE, hasCapability, isOrgTeamInviteRole } from '@cio/utils/constants';
import type { CourseContentItemRow } from '@cio/db/queries/course';
import {
  getCompletedExerciseIdsForMember,
  getCompletedLessonIdsForProfile,
  getExerciseProgressionPolicies,
  getLessonProgressionPolicies
} from '@cio/db/queries/course';
import { getGroupMemberIdByCourseAndProfile } from '@cio/db/queries/group';
import { annotateCourseContentWithProgression } from '@cio/core/services/course/progression';
import { orgCapabilityMiddleware } from '@api/middlewares/org-capability';
import { orgTeamMemberMiddleware } from '@api/middlewares/org-team-member';

// This file exists to fail loudly the day someone grants STAFF a pedagogical
// or financial right, or reopens the unlocked-content path it was excluded
// from in progression.ts. See prd/scolarite/README.md § Invariants.

vi.mock('@cio/db/queries/course', () => ({
  getLessonProgressionPolicies: vi.fn(),
  getExerciseProgressionPolicies: vi.fn(),
  getCompletedLessonIdsForProfile: vi.fn(),
  getCompletedExerciseIdsForMember: vi.fn()
}));

vi.mock('@cio/db/queries/group', () => ({
  getGroupMemberIdByCourseAndProfile: vi.fn()
}));

const mockedGetLessonProgressionPolicies = vi.mocked(getLessonProgressionPolicies);
const mockedGetExerciseProgressionPolicies = vi.mocked(getExerciseProgressionPolicies);
const mockedGetCompletedLessonIdsForProfile = vi.mocked(getCompletedLessonIdsForProfile);
const mockedGetCompletedExerciseIdsForMember = vi.mocked(getCompletedExerciseIdsForMember);
const mockedGetGroupMemberIdByCourseAndProfile = vi.mocked(getGroupMemberIdByCourseAndProfile);

function buildContentItem(overrides: Partial<CourseContentItemRow> = {}): CourseContentItemRow {
  return {
    id: 'lesson-1',
    type: ContentType.Lesson,
    title: 'Introduction',
    order: 0,
    createdAt: null,
    sectionId: null,
    isUnlocked: true,
    isComplete: false,
    lessonAt: null,
    callUrl: null,
    hasNoteContent: true,
    hasSlideContent: false,
    videosCount: 0,
    documentsCount: 0,
    questionCount: null,
    dueBy: null,
    ...overrides
  };
}

function buildFakeContext(orgRoles: Record<string, number>): { context: Context; next: Next } {
  const context = {
    get: (key: string) => (key === 'user' ? { id: 'user-1' } : key === 'orgRoles' ? orgRoles : undefined),
    req: { header: () => 'org-1' },
    json: (body: unknown, status: number) => ({ body, status })
  } as unknown as Context;

  const next = vi.fn(async () => {}) as unknown as Next;

  return { context, next };
}

describe('STAFF has no pedagogical or financial capability', () => {
  it('cannot write course content', () => {
    expect(hasCapability(ROLE.STAFF, CAPABILITY.COURSE_CONTENT_WRITE)).toBe(false);
  });

  it('cannot touch billing', () => {
    expect(hasCapability(ROLE.STAFF, CAPABILITY.ORG_BILLING)).toBe(false);
  });

  it('can aggregate assessment results', () => {
    expect(hasCapability(ROLE.STAFF, CAPABILITY.ASSESSMENT_AGGREGATE)).toBe(true);
  });
});

// Planning a paper and destroying a graded one are two different acts: the
// marks cascade with the assessment row, so only the ADMIN may delete.
describe('deleting an assessment stays with the ADMIN', () => {
  it('plans papers without being able to delete one', () => {
    expect(hasCapability(ROLE.STAFF, CAPABILITY.ASSESSMENT_PLAN)).toBe(true);
    expect(hasCapability(ROLE.STAFF, CAPABILITY.ASSESSMENT_DELETE)).toBe(false);
  });

  it('refuses the TUTOR and the STUDENT too', () => {
    expect(hasCapability(ROLE.TUTOR, CAPABILITY.ASSESSMENT_DELETE)).toBe(false);
    expect(hasCapability(ROLE.STUDENT, CAPABILITY.ASSESSMENT_DELETE)).toBe(false);
  });

  it('grants it to the ADMIN alone', () => {
    expect(hasCapability(ROLE.ADMIN, CAPABILITY.ASSESSMENT_DELETE)).toBe(true);
  });

  it('closes the gate on a STAFF at the middleware', async () => {
    const refused = buildFakeContext({ 'org-1': ROLE.STAFF });
    const result = (await orgCapabilityMiddleware(CAPABILITY.ASSESSMENT_DELETE)(refused.context, refused.next)) as {
      status: number;
    };

    expect(result.status).toBe(403);
    expect(refused.next).not.toHaveBeenCalled();

    const admitted = buildFakeContext({ 'org-1': ROLE.ADMIN });
    await orgCapabilityMiddleware(CAPABILITY.ASSESSMENT_DELETE)(admitted.context, admitted.next);
    expect(admitted.next).toHaveBeenCalled();
  });
});

// Enrolling a pupil is the scolarité's trade; a course is not. The two rights
// are separate so the audience screens can be opened to STAFF without opening
// the courses with them.
describe('STAFF holds the audience, never the courses', () => {
  it('reads and invites the organization students', () => {
    expect(hasCapability(ROLE.STAFF, CAPABILITY.AUDIENCE_MANAGE)).toBe(true);
  });

  it('never enrols anyone into a course of its own choosing', () => {
    expect(hasCapability(ROLE.STAFF, CAPABILITY.COURSE_ENROLL)).toBe(false);
  });

  it('leaves both rights to the teaching team', () => {
    for (const role of [ROLE.ADMIN, ROLE.TUTOR]) {
      expect(hasCapability(role, CAPABILITY.AUDIENCE_MANAGE)).toBe(true);
      expect(hasCapability(role, CAPABILITY.COURSE_ENROLL)).toBe(true);
    }
  });

  it('grants a STUDENT neither', () => {
    expect(hasCapability(ROLE.STUDENT, CAPABILITY.AUDIENCE_MANAGE)).toBe(false);
    expect(hasCapability(ROLE.STUDENT, CAPABILITY.COURSE_ENROLL)).toBe(false);
  });

  it('passes the audience gate and is refused by the course-enrolment gate', async () => {
    const admitted = buildFakeContext({ 'org-1': ROLE.STAFF });
    await orgCapabilityMiddleware(CAPABILITY.AUDIENCE_MANAGE)(admitted.context, admitted.next);
    expect(admitted.next).toHaveBeenCalled();

    const refused = buildFakeContext({ 'org-1': ROLE.STAFF });
    const result = (await orgCapabilityMiddleware(CAPABILITY.COURSE_ENROLL)(refused.context, refused.next)) as {
      status: number;
    };

    expect(result.status).toBe(403);
    expect(refused.next).not.toHaveBeenCalled();
  });
});

describe('STAFF is invitable from the org team settings', () => {
  it('is offered alongside ADMIN and TUTOR', () => {
    expect(isOrgTeamInviteRole(ROLE.STAFF)).toBe(true);
    expect(isOrgTeamInviteRole(ROLE.ADMIN)).toBe(true);
    expect(isOrgTeamInviteRole(ROLE.TUTOR)).toBe(true);
  });

  it('never offers STUDENT — that membership comes from a course or an import', () => {
    expect(isOrgTeamInviteRole(ROLE.STUDENT)).toBe(false);
  });
});

describe('STAFF is not an org team member', () => {
  it('is refused by orgTeamMemberMiddleware, same as any non ADMIN/TUTOR role', async () => {
    const { context, next } = buildFakeContext({ 'org-1': ROLE.STAFF });

    const result = (await orgTeamMemberMiddleware(context, next)) as { status: number };

    expect(result.status).toBe(403);
    expect(next).not.toHaveBeenCalled();
  });
});

describe('STAFF gets the locked, sequential course view', () => {
  const baseParams = {
    courseId: 'course-1',
    profileId: 'profile-1',
    progressionMode: 'sequential' as const,
    contentRows: [buildContentItem()],
    isContentGroupingEnabled: false
  };

  beforeEach(() => {
    vi.clearAllMocks();
    mockedGetLessonProgressionPolicies.mockResolvedValue([]);
    mockedGetExerciseProgressionPolicies.mockResolvedValue([]);
    mockedGetCompletedLessonIdsForProfile.mockResolvedValue(new Set());
    mockedGetCompletedExerciseIdsForMember.mockResolvedValue(new Set());
    mockedGetGroupMemberIdByCourseAndProfile.mockResolvedValue(null as never);
  });

  it('produces the same output for STAFF as for STUDENT', async () => {
    const staffResult = await annotateCourseContentWithProgression({ ...baseParams, roleId: ROLE.STAFF });
    const studentResult = await annotateCourseContentWithProgression({ ...baseParams, roleId: ROLE.STUDENT });

    expect(staffResult).toEqual(studentResult);
  });

  it('produces the unlocked view for a non-member (roleId: null) — the 1.6 non-regression guard', async () => {
    const nullResult = await annotateCourseContentWithProgression({ ...baseParams, roleId: null });

    expect(nullResult.items.every((item) => item.accessible === true)).toBe(true);
  });
});
