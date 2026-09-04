import { beforeEach, describe, expect, it, vi } from 'vitest';

import { CAPABILITY, ROLE, hasCapability } from '@cio/utils/constants';
import { ZCreateSeance, ZDuplicateWeek } from '@cio/utils/validation/timetable';
import { createSeances, listSeancesInWindow } from '@cio/db/queries/timetable';
import { getCohortById, listCohortIdsForMember, listCohortIdsForTeacher } from '@cio/db/queries/cohort';
import { createSeanceService, duplicateWeekService, listTimetableService } from '@api/services/timetable';
import type { TCohort } from '@cio/db/types';

// The timetable is the set of séances — model A. This file pins the two things
// that decision buys: a week is duplicated by *writing rows*, and reading is a
// portée rather than a capability.
// See prd/scolarite/classes-seances-assiduite.md § 5.1 and § 5.3.

vi.mock('@cio/db/queries/timetable', () => ({
  listSeancesInWindow: vi.fn(),
  createSeance: vi.fn(),
  createSeances: vi.fn(),
  getSeanceInOrg: vi.fn(),
  updateSeance: vi.fn(),
  deleteSeance: vi.fn()
}));

vi.mock('@cio/db/queries/cohort', () => ({
  getCohortById: vi.fn(),
  listCohortIdsForMember: vi.fn(),
  listCohortIdsForTeacher: vi.fn(),
  listTeachingProfiles: vi.fn()
}));

vi.mock('@cio/db/queries/assessment', () => ({
  getSubjectById: vi.fn()
}));

const mockedListSeances = vi.mocked(listSeancesInWindow);
const mockedCreateSeances = vi.mocked(createSeances);
const mockedGetCohortById = vi.mocked(getCohortById);
const mockedListCohortIdsForMember = vi.mocked(listCohortIdsForMember);
const mockedListCohortIdsForTeacher = vi.mocked(listCohortIdsForTeacher);

const ORG = '00000000-0000-4000-8000-00000000000a';
// Real uuids: these travel through Zod, which is the point of parsing the
// payloads here rather than hand-building them.
const CLASS_ID = '11111111-1111-4111-8111-111111111111';
const OTHER_CLASS = '22222222-2222-4222-8222-222222222222';
const SUBJECT_ID = '33333333-3333-4333-8333-333333333333';
const STAFF_ID = '44444444-4444-4444-8444-444444444444';
const TUTOR_ID = '55555555-5555-4555-8555-555555555555';

const SCOLARITE = { profileId: STAFF_ID, roleId: ROLE.STAFF };
const TEACHER = { profileId: TUTOR_ID, roleId: ROLE.TUTOR };

function buildClass(overrides: Partial<TCohort> = {}): TCohort {
  return { id: CLASS_ID, organizationId: ORG, name: 'MPSI 1', niveau: 'MPSI', ...overrides } as TCohort;
}

function buildSeance(startsAt: string, endsAt: string) {
  return {
    id: `seance-${startsAt}`,
    cohortId: CLASS_ID,
    cohortName: 'MPSI 1',
    subjectId: SUBJECT_ID,
    subjectName: 'Mathématiques',
    subjectShortName: 'Maths',
    teacherProfileId: TUTOR_ID,
    teacherName: 'Prof',
    room: 'B12',
    startsAt,
    endsAt
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  mockedListSeances.mockResolvedValue([]);
  mockedListCohortIdsForMember.mockResolvedValue([]);
  mockedListCohortIdsForTeacher.mockResolvedValue([]);
  mockedCreateSeances.mockResolvedValue(0);
});

describe('a séance opens a class, and only a class', () => {
  it('refuses a cohort without a niveau, as not found', async () => {
    mockedGetCohortById.mockResolvedValue(buildClass({ niveau: null }));

    const data = ZCreateSeance.parse({
      cohortId: CLASS_ID,
      subjectId: SUBJECT_ID,
      startsAt: '2026-09-07T08:00:00.000Z',
      endsAt: '2026-09-07T10:00:00.000Z'
    });

    await expect(createSeanceService(ORG, STAFF_ID, data)).rejects.toMatchObject({
      code: 'CLASS_NOT_FOUND',
      statusCode: 404
    });
  });

  it('refuses a séance that ends before it starts, in validation', () => {
    const parsed = ZCreateSeance.safeParse({
      cohortId: CLASS_ID,
      subjectId: SUBJECT_ID,
      startsAt: '2026-09-07T10:00:00.000Z',
      endsAt: '2026-09-07T08:00:00.000Z'
    });

    expect(parsed.success).toBe(false);
  });

  it('accepts a slot with nobody in front of it', () => {
    const parsed = ZCreateSeance.safeParse({
      cohortId: CLASS_ID,
      subjectId: SUBJECT_ID,
      startsAt: '2026-09-07T08:00:00.000Z',
      endsAt: '2026-09-07T10:00:00.000Z'
    });

    expect(parsed.success).toBe(true);
    expect(parsed.success && parsed.data.teacherProfileId).toBeNull();
  });
});

describe('duplicating a week writes rows, and says how many', () => {
  const MONDAY = '2026-09-07T08:00:00.000Z';

  beforeEach(() => {
    mockedGetCohortById.mockResolvedValue(buildClass());
    mockedListSeances.mockResolvedValue([
      buildSeance(MONDAY, '2026-09-07T10:00:00.000Z'),
      buildSeance('2026-09-09T14:00:00.000Z', '2026-09-09T16:00:00.000Z')
    ]);
    mockedCreateSeances.mockImplementation(async (rows) => rows.length);
  });

  it('shifts every séance by whole weeks, up to the last week that starts in the period', async () => {
    const data = ZDuplicateWeek.parse({ cohortId: CLASS_ID, weekOf: MONDAY, until: '2026-09-28T00:00:00.000Z' });

    const result = await duplicateWeekService(ORG, STAFF_ID, data);

    expect(result).toEqual({ created: 6, weeks: 3 });

    const written = mockedCreateSeances.mock.calls[0][0];
    expect(written[0].startsAt).toBe('2026-09-14T08:00:00.000Z');
    expect(written[0].endsAt).toBe('2026-09-14T10:00:00.000Z');
    expect(written.at(-1)?.startsAt).toBe('2026-09-30T14:00:00.000Z');
  });

  it('keeps the room and the teacher of each copied séance', async () => {
    const data = ZDuplicateWeek.parse({ cohortId: CLASS_ID, weekOf: MONDAY, until: '2026-09-14T00:00:00.000Z' });

    await duplicateWeekService(ORG, STAFF_ID, data);

    const written = mockedCreateSeances.mock.calls[0][0];
    expect(written[0]).toMatchObject({ room: 'B12', teacherProfileId: TUTOR_ID, cohortId: CLASS_ID });
  });

  it('refuses to duplicate an empty week rather than writing nothing in silence', async () => {
    mockedListSeances.mockResolvedValue([]);
    const data = ZDuplicateWeek.parse({ cohortId: CLASS_ID, weekOf: MONDAY, until: '2026-09-28T00:00:00.000Z' });

    await expect(duplicateWeekService(ORG, STAFF_ID, data)).rejects.toMatchObject({
      code: 'SEANCE_WEEK_EMPTY',
      statusCode: 400
    });

    expect(mockedCreateSeances).not.toHaveBeenCalled();
  });
});

describe('reading the timetable is a portée, not a capability', () => {
  const WINDOW = { from: '2026-09-07T00:00:00.000Z', to: '2026-09-14T00:00:00.000Z' };

  it('gives the scolarité the whole organization, without asking for his classes', async () => {
    await listTimetableService(ORG, WINDOW, SCOLARITE);

    expect(mockedListCohortIdsForTeacher).not.toHaveBeenCalled();
    expect(mockedListSeances).toHaveBeenCalledWith(expect.objectContaining({ cohortIds: undefined }));
  });

  it('gives a teacher the classes he holds, plus the hours he stands in front of', async () => {
    mockedListCohortIdsForTeacher.mockResolvedValue([CLASS_ID]);

    await listTimetableService(ORG, WINDOW, TEACHER);

    expect(mockedListSeances).toHaveBeenCalledWith(expect.objectContaining({ cohortIds: [CLASS_ID] }));
    expect(mockedListSeances).toHaveBeenCalledWith(expect.objectContaining({ teacherProfileId: TUTOR_ID }));
  });

  it('narrows a class he does not hold to his own hours there, rather than refusing', async () => {
    mockedListCohortIdsForTeacher.mockResolvedValue([CLASS_ID]);

    await listTimetableService(ORG, { ...WINDOW, cohortId: OTHER_CLASS }, TEACHER);

    expect(mockedListSeances).toHaveBeenCalledWith(
      expect.objectContaining({ cohortIds: [OTHER_CLASS], teacherProfileId: TUTOR_ID })
    );
  });

  it('folds the two readings into one list, without duplicating a séance', async () => {
    mockedListCohortIdsForTeacher.mockResolvedValue([CLASS_ID]);
    const shared = buildSeance('2026-09-07T08:00:00.000Z', '2026-09-07T10:00:00.000Z');
    mockedListSeances.mockResolvedValue([shared]);

    const seances = await listTimetableService(ORG, WINDOW, TEACHER);

    expect(seances).toHaveLength(1);
  });
});

describe('who lays the timetable down', () => {
  it('is the scolarité, never the teacher who is placed on it', () => {
    expect(hasCapability(ROLE.ADMIN, CAPABILITY.TIMETABLE_WRITE)).toBe(true);
    expect(hasCapability(ROLE.STAFF, CAPABILITY.TIMETABLE_WRITE)).toBe(true);
    expect(hasCapability(ROLE.TUTOR, CAPABILITY.TIMETABLE_WRITE)).toBe(false);
    expect(hasCapability(ROLE.STUDENT, CAPABILITY.TIMETABLE_WRITE)).toBe(false);
  });
});
