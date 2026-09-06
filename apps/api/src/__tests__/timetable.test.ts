import { beforeEach, describe, expect, it, vi } from 'vitest';

import { CAPABILITY, ROLE, hasCapability } from '@cio/utils/constants';
import { ZCreateSeance, ZCreateSeanceRule } from '@cio/utils/validation/timetable';
import {
  createSeanceAttachment,
  listSeanceAttachments,
  createSeance,
  createSeanceRule,
  createSeances,
  deleteRuleSeancesFrom,
  deleteSeance,
  getSeanceInOrg,
  getSeanceRuleInOrg,
  listRuleOccupiedDays,
  listSeancesInWindow,
  updateSeance,
  updateSeanceRule
} from '@cio/db/queries/timetable';
import {
  getCohortById,
  listCohortIdsForMember,
  listCohortIdsForTeacher,
  listTeachingProfiles
} from '@cio/db/queries/cohort';
import { getClassGroup, listRuleTeacherIds } from '@cio/db/queries/timetable';
import { getSubjectById } from '@cio/db/queries/assessment';
import {
  createSeanceAttachmentService,
  createSeanceRuleService,
  createSeanceService,
  deleteSeanceService,
  listTimetableService,
  updateSeanceRuleService,
  updateSeanceService
} from '@api/services/timetable';
import type { TCohort, TSeance, TSeanceRule } from '@cio/db/types';

// The timetable is a rule that generates séances, and the séances are what
// exist (§ 5.1, révisé le 4 septembre 2026). This file pins the three things
// that decision costs: materialisation, the two exceptions of the norm, and the
// occurrence somebody touched, which regeneration must never undo.

vi.mock('@cio/db/queries/timetable', () => ({
  listSeancesInWindow: vi.fn(),
  createSeance: vi.fn(),
  createSeances: vi.fn(),
  getSeanceInOrg: vi.fn(),
  updateSeance: vi.fn(),
  deleteSeance: vi.fn(),
  deleteRuleSeancesFrom: vi.fn(),
  listRuleOccupiedDays: vi.fn(),
  listSeanceRules: vi.fn(),
  createSeanceRule: vi.fn(),
  getSeanceRuleInOrg: vi.fn(),
  updateSeanceRule: vi.fn(),
  deleteSeanceRule: vi.fn(),
  // Le service des séances passe par la garde des groupes ; un `vi.mock` par
  // domaine doit nommer tout ce que le code sous test en tire, sinon l'import
  // rend `undefined` et l'échec arrive loin de sa cause.
  getClassGroup: vi.fn(),
  listClassGroups: vi.fn(),
  createClassGroup: vi.fn(),
  updateClassGroup: vi.fn(),
  deleteClassGroup: vi.fn(),
  listClassGroupMembers: vi.fn(),
  setClassGroupMembers: vi.fn(),
  listClassGroupMemberIds: vi.fn(),
  // La co-animation : « qui enseigne cette heure » vit dans une liaison, donc
  // dans ce même domaine.
  listTeachersOfSeances: vi.fn(),
  setSeanceTeachers: vi.fn(),
  addSeanceTeachers: vi.fn(),
  listTeachersOfRules: vi.fn(),
  setSeanceRuleTeachers: vi.fn(),
  listRuleTeacherIds: vi.fn(),
  // Les pièces jointes vivent dans le même domaine.
  listSeanceAttachments: vi.fn(),
  createSeanceAttachment: vi.fn(),
  getSeanceAttachment: vi.fn(),
  deleteSeanceAttachment: vi.fn(),
  listClassGroupMemberIds: vi.fn()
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
const mockedCreateSeance = vi.mocked(createSeance);
const mockedCreateRule = vi.mocked(createSeanceRule);
const mockedGetRule = vi.mocked(getSeanceRuleInOrg);
const mockedUpdateRule = vi.mocked(updateSeanceRule);
const mockedDeleteRuleSeancesFrom = vi.mocked(deleteRuleSeancesFrom);
const mockedListOccupiedDays = vi.mocked(listRuleOccupiedDays);
const mockedGetSeance = vi.mocked(getSeanceInOrg);
const mockedUpdateSeance = vi.mocked(updateSeance);
const mockedDeleteSeance = vi.mocked(deleteSeance);
const mockedGetCohortById = vi.mocked(getCohortById);
const mockedListCohortIdsForMember = vi.mocked(listCohortIdsForMember);
const mockedListCohortIdsForTeacher = vi.mocked(listCohortIdsForTeacher);
const mockedGetSubjectById = vi.mocked(getSubjectById);
const mockedGetClassGroup = vi.mocked(getClassGroup);
const mockedListTeachingProfiles = vi.mocked(listTeachingProfiles);
const mockedListRuleTeacherIds = vi.mocked(listRuleTeacherIds);

const ORG = '00000000-0000-4000-8000-00000000000a';
const CLASS_ID = '11111111-1111-4111-8111-111111111111';
const OTHER_CLASS = '22222222-2222-4222-8222-222222222222';
const SUBJECT_ID = '33333333-3333-4333-8333-333333333333';
const STAFF_ID = '44444444-4444-4444-8444-444444444444';
const TUTOR_ID = '55555555-5555-4555-8555-555555555555';
const RULE_ID = '66666666-6666-4666-8666-666666666666';
const GROUP_ID = '88888888-8888-4888-8888-888888888888';

const SCOLARITE = { profileId: STAFF_ID, roleId: ROLE.STAFF };
const TEACHER = { profileId: TUTOR_ID, roleId: ROLE.TUTOR };

function buildClass(overrides: Partial<TCohort> = {}): TCohort {
  return { id: CLASS_ID, organizationId: ORG, name: 'MPSI 1', niveau: 'MPSI', ...overrides } as TCohort;
}

function buildRule(overrides: Partial<TSeanceRule> = {}): TSeanceRule {
  return {
    id: RULE_ID,
    organizationId: ORG,
    cohortId: CLASS_ID,
    subjectId: SUBJECT_ID,
    room: 'B12',
    startsOn: '2026-09-07',
    startsAtLocal: '08:00',
    endsAtLocal: '10:00',
    timezone: 'Africa/Casablanca',
    rrule: 'FREQ=WEEKLY;BYDAY=MO;UNTIL=20261005',
    exdates: [],
    createdByProfileId: STAFF_ID,
    createdAt: '2026-09-04T00:00:00.000Z',
    updatedAt: null,
    ...overrides
  } as TSeanceRule;
}

function buildSeance(overrides: Partial<TSeance> = {}): TSeance {
  return {
    id: '77777777-7777-4777-8777-777777777777',
    organizationId: ORG,
    cohortId: CLASS_ID,
    subjectId: SUBJECT_ID,
    room: 'B12',
    startsLocal: '2026-09-21T08:00:00',
    endsLocal: '2026-09-21T10:00:00',
    timezone: 'Africa/Casablanca',
    ruleId: RULE_ID,
    isDetached: false,
    createdByProfileId: STAFF_ID,
    createdAt: '2026-09-04T00:00:00.000Z',
    updatedAt: null,
    ...overrides
  } as TSeance;
}

beforeEach(() => {
  vi.clearAllMocks();
  mockedListSeances.mockResolvedValue([]);
  mockedListCohortIdsForMember.mockResolvedValue([]);
  mockedListCohortIdsForTeacher.mockResolvedValue([]);
  mockedListOccupiedDays.mockResolvedValue([]);
  mockedCreateSeances.mockImplementation(async (rows) => rows.map((_, index) => `seance-${index}`));
  mockedGetCohortById.mockResolvedValue(buildClass());
  mockedGetSubjectById.mockResolvedValue({ id: SUBJECT_ID, organizationId: ORG } as never);
  mockedDeleteRuleSeancesFrom.mockResolvedValue(0);
  mockedListRuleTeacherIds.mockResolvedValue([]);
});

describe('a rule writes its séances, in wall-clock hours', () => {
  it('materialises one line per occurrence, at the hour the rule names', async () => {
    mockedCreateRule.mockResolvedValue(buildRule());

    const data = ZCreateSeanceRule.parse({
      cohortId: CLASS_ID,
      subjectId: SUBJECT_ID,
      startsOn: '2026-09-07',
      startsAtLocal: '08:00',
      endsAtLocal: '10:00',
      rrule: 'FREQ=WEEKLY;BYDAY=MO;UNTIL=20261005'
    });

    const result = await createSeanceRuleService(ORG, STAFF_ID, data);

    expect(result.created).toBe(5);

    const written = mockedCreateSeances.mock.calls[0][0];
    expect(written[0].startsLocal).toBe('2026-09-07T08:00:00');
    expect(written[0].endsLocal).toBe('2026-09-07T10:00:00');
    expect(written.at(-1)?.startsLocal).toBe('2026-10-05T08:00:00');
  });

  it('keeps the same wall-clock hour across the 20 September return to GMT', async () => {
    mockedCreateRule.mockResolvedValue(buildRule());

    const data = ZCreateSeanceRule.parse({
      cohortId: CLASS_ID,
      subjectId: SUBJECT_ID,
      startsOn: '2026-09-07',
      startsAtLocal: '08:00',
      endsAtLocal: '10:00',
      rrule: 'FREQ=WEEKLY;BYDAY=MO;UNTIL=20261005'
    });

    await createSeanceRuleService(ORG, STAFF_ID, data);

    const written = mockedCreateSeances.mock.calls[0][0];
    const afterTheChange = written.filter((row) => row.startsLocal >= '2026-09-21');

    expect(afterTheChange.length).toBeGreaterThan(0);
    for (const row of afterTheChange) {
      expect(row.startsLocal.slice(11)).toBe('08:00:00');
    }
  });

  it('refuses a rule that would produce nothing, rather than leaving an empty week', async () => {
    mockedCreateRule.mockResolvedValue(buildRule({ rrule: 'FREQ=WEEKLY;BYDAY=MO;UNTIL=20260901' }));

    const data = ZCreateSeanceRule.parse({
      cohortId: CLASS_ID,
      subjectId: SUBJECT_ID,
      startsOn: '2026-09-07',
      startsAtLocal: '08:00',
      endsAtLocal: '10:00',
      rrule: 'FREQ=WEEKLY;BYDAY=MO;UNTIL=20260901'
    });

    await expect(createSeanceRuleService(ORG, STAFF_ID, data)).rejects.toMatchObject({
      code: 'SEANCE_RULE_EMPTY',
      statusCode: 400
    });
  });

  it('refuses a rule whose FREQ cannot be read, in validation', () => {
    expect(
      ZCreateSeanceRule.safeParse({
        cohortId: CLASS_ID,
        subjectId: SUBJECT_ID,
        startsOn: '2026-09-07',
        startsAtLocal: '08:00',
        endsAtLocal: '10:00',
        rrule: 'BYDAY=MO'
      }).success
    ).toBe(false);
  });

  it('refuses an hour carrying an offset — a séance is wall-clock, not an instant', () => {
    expect(
      ZCreateSeance.safeParse({
        cohortId: CLASS_ID,
        subjectId: SUBJECT_ID,
        startsLocal: '2026-09-07T08:00:00Z',
        endsLocal: '2026-09-07T10:00:00Z'
      }).success
    ).toBe(false);
  });

  it('skips the days a rule already occupies, so saving twice does not duplicate', async () => {
    mockedCreateRule.mockResolvedValue(buildRule());
    mockedListOccupiedDays.mockResolvedValue(['2026-09-07', '2026-09-14']);

    const data = ZCreateSeanceRule.parse({
      cohortId: CLASS_ID,
      subjectId: SUBJECT_ID,
      startsOn: '2026-09-07',
      startsAtLocal: '08:00',
      endsAtLocal: '10:00',
      rrule: 'FREQ=WEEKLY;BYDAY=MO;UNTIL=20261005'
    });

    const result = await createSeanceRuleService(ORG, STAFF_ID, data);

    expect(result.created).toBe(3);
  });
});

describe('the replica that is not a timetable', () => {
  it('refuses an identical séance — same class, matière, hours, professeur and salle', async () => {
    mockedListSeances.mockResolvedValue([
      {
        id: 'existing',
        cohortId: CLASS_ID,
        cohortName: 'MPSI 1',
        type: 'cours',
        subjectId: SUBJECT_ID,
        subjectName: 'Mathématiques',
        subjectShortName: 'Maths',
        teachers: [],
        groupId: null,
        groupName: null,
        room: 'B12',
        startsLocal: '2026-09-07T08:00:00',
        endsLocal: '2026-09-07T10:00:00',
        timezone: 'Africa/Casablanca',
        ruleId: null,
        isDetached: false
      }
    ]);

    const data = ZCreateSeance.parse({
      cohortId: CLASS_ID,
      subjectId: SUBJECT_ID,
      room: 'B12',
      startsLocal: '2026-09-07T08:00',
      endsLocal: '2026-09-07T10:00'
    });

    await expect(createSeanceService(ORG, STAFF_ID, data)).rejects.toMatchObject({
      code: 'SEANCE_DUPLICATE',
      statusCode: 409
    });
  });

  it('lets the same class sit twice at the same hour in two rooms — a TP in two groups', async () => {
    mockedListSeances.mockResolvedValue([
      {
        id: 'group-a',
        cohortId: CLASS_ID,
        cohortName: 'MPSI 1',
        type: 'cours',
        subjectId: SUBJECT_ID,
        subjectName: 'Physique',
        subjectShortName: 'Phys',
        teachers: [{ profileId: TUTOR_ID, name: 'Prof A' }],
        groupId: null,
        groupName: null,
        room: 'Labo 1',
        startsLocal: '2026-09-07T08:00:00',
        endsLocal: '2026-09-07T10:00:00',
        timezone: 'Africa/Casablanca',
        ruleId: null,
        isDetached: false
      }
    ]);
    mockedCreateSeance.mockResolvedValue(buildSeance());

    const data = ZCreateSeance.parse({
      cohortId: CLASS_ID,
      subjectId: SUBJECT_ID,
      room: 'Labo 2',
      startsLocal: '2026-09-07T08:00',
      endsLocal: '2026-09-07T10:00'
    });

    await expect(createSeanceService(ORG, STAFF_ID, data)).resolves.toBeDefined();
  });
});

describe('the occurrence somebody touched', () => {
  it('is detached the moment it is moved, so regeneration leaves it alone', async () => {
    mockedGetSeance.mockResolvedValue(buildSeance());
    mockedUpdateSeance.mockResolvedValue(buildSeance({ isDetached: true }));

    await updateSeanceService(buildSeance().id, ORG, {
      startsLocal: '2026-09-21T09:00',
      endsLocal: '2026-09-21T11:00'
    });

    expect(mockedUpdateSeance).toHaveBeenCalledWith(
      buildSeance().id,
      expect.objectContaining({ isDetached: true, startsLocal: '2026-09-21T09:00:00' })
    );
  });

  it('is not detached when it never belonged to a rule', async () => {
    mockedGetSeance.mockResolvedValue(buildSeance({ ruleId: null }));
    mockedUpdateSeance.mockResolvedValue(buildSeance({ ruleId: null }));

    await updateSeanceService(buildSeance().id, ORG, {
      startsLocal: '2026-09-21T09:00',
      endsLocal: '2026-09-21T11:00'
    });

    expect(mockedUpdateSeance.mock.calls[0][1]).not.toHaveProperty('isDetached');
  });

  it('survives a rewrite of its rule — only the untouched future is cleared', async () => {
    mockedGetRule.mockResolvedValue(buildRule());
    mockedUpdateRule.mockResolvedValue(buildRule({ startsAtLocal: '09:00', endsAtLocal: '11:00' }));

    const data = ZCreateSeanceRule.parse({
      cohortId: CLASS_ID,
      subjectId: SUBJECT_ID,
      startsOn: '2026-09-07',
      startsAtLocal: '09:00',
      endsAtLocal: '11:00',
      rrule: 'FREQ=WEEKLY;BYDAY=MO;UNTIL=20261005'
    });

    await updateSeanceRuleService(RULE_ID, ORG, STAFF_ID, data);

    // The query itself refuses to touch detached rows; the service must call it
    // rather than deleting by rule id on its own.
    expect(mockedDeleteRuleSeancesFrom).toHaveBeenCalledTimes(1);
  });
});

describe('the two exceptions of the norm', () => {
  it('« cette séance » records the day as an EXDATE, so it does not come back', async () => {
    mockedGetSeance.mockResolvedValue(buildSeance());
    mockedGetRule.mockResolvedValue(buildRule());
    mockedUpdateRule.mockResolvedValue(buildRule({ exdates: ['2026-09-21'] }));
    mockedDeleteSeance.mockResolvedValue(true);

    await deleteSeanceService(buildSeance().id, ORG, 'this');

    expect(mockedUpdateRule).toHaveBeenCalledWith(RULE_ID, { exdates: ['2026-09-21'] });
    expect(mockedDeleteSeance).toHaveBeenCalledTimes(1);
  });

  it('« toute la série » truncates the rule the day before, and clears what follows', async () => {
    mockedGetSeance.mockResolvedValue(buildSeance());
    mockedGetRule.mockResolvedValue(buildRule());
    mockedUpdateRule.mockResolvedValue(buildRule());
    mockedDeleteRuleSeancesFrom.mockResolvedValue(3);

    const result = await deleteSeanceService(buildSeance().id, ORG, 'series');

    expect(mockedUpdateRule).toHaveBeenCalledWith(RULE_ID, {
      rrule: 'FREQ=WEEKLY;BYDAY=MO;UNTIL=20260920'
    });
    expect(mockedDeleteRuleSeancesFrom).toHaveBeenCalledWith(RULE_ID, '2026-09-21');
    expect(result.removed).toBe(3);
  });

  it('removes a detached occurrence explicitly, since the sweep skips it', async () => {
    mockedGetSeance.mockResolvedValue(buildSeance({ isDetached: true }));
    mockedGetRule.mockResolvedValue(buildRule());
    mockedUpdateRule.mockResolvedValue(buildRule());
    mockedDeleteRuleSeancesFrom.mockResolvedValue(2);
    mockedDeleteSeance.mockResolvedValue(true);

    const result = await deleteSeanceService(buildSeance().id, ORG, 'series');

    expect(mockedDeleteSeance).toHaveBeenCalledTimes(1);
    expect(result.removed).toBe(3);
  });
});

describe('reading the timetable is a portée, not a capability', () => {
  const WINDOW = { from: '2026-09-07', to: '2026-09-14' };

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
});

describe('who lays the timetable down', () => {
  it('is the scolarité, never the teacher who is placed on it', () => {
    expect(hasCapability(ROLE.ADMIN, CAPABILITY.TIMETABLE_WRITE)).toBe(true);
    expect(hasCapability(ROLE.STAFF, CAPABILITY.TIMETABLE_WRITE)).toBe(true);
    expect(hasCapability(ROLE.TUTOR, CAPABILITY.TIMETABLE_WRITE)).toBe(false);
    expect(hasCapability(ROLE.STUDENT, CAPABILITY.TIMETABLE_WRITE)).toBe(false);
  });
});

describe('le groupe, subdivision et non appartenance', () => {
  it('refuse un groupe qui appartient à une autre classe', async () => {
    mockedGetClassGroup.mockResolvedValue({
      id: GROUP_ID,
      organizationId: ORG,
      cohortId: OTHER_CLASS,
      kind: 'TP',
      name: 'TP A',
      position: 0,
      createdAt: '2026-09-05T00:00:00.000Z',
      updatedAt: null
    });

    const data = ZCreateSeance.parse({
      cohortId: CLASS_ID,
      groupId: GROUP_ID,
      subjectId: SUBJECT_ID,
      startsLocal: '2026-09-07T08:00',
      endsLocal: '2026-09-07T10:00'
    });

    await expect(createSeanceService(ORG, STAFF_ID, data)).rejects.toMatchObject({
      code: 'CLASS_GROUP_NOT_FOUND',
      statusCode: 404
    });
  });

  it('laisse passer une séance de classe entière sans jamais lire un groupe', async () => {
    mockedListSeances.mockResolvedValue([]);
    mockedCreateSeance.mockResolvedValue(buildSeance());

    const data = ZCreateSeance.parse({
      cohortId: CLASS_ID,
      subjectId: SUBJECT_ID,
      startsLocal: '2026-09-07T08:00',
      endsLocal: '2026-09-07T10:00'
    });

    await createSeanceService(ORG, STAFF_ID, data);

    expect(mockedGetClassGroup).not.toHaveBeenCalled();
  });

  it('ne prend pas deux TP de groupes différents pour une réplique', async () => {
    // Même classe, même matière, même heure, même salle même : seul le groupe
    // les sépare. C'est la forme normale d'un TP dédoublé, pas un double clic.
    mockedListSeances.mockResolvedValue([
      {
        id: 'groupe-a',
        cohortId: CLASS_ID,
        cohortName: 'MPSI 1',
        type: 'cours',
        subjectId: SUBJECT_ID,
        subjectName: 'Physique',
        subjectShortName: 'Phys',
        teachers: [{ profileId: TUTOR_ID, name: 'Prof A' }],
        groupId: '99999999-9999-4999-8999-999999999999',
        groupName: 'TP A',
        room: 'Labo 1',
        startsLocal: '2026-09-07T08:00:00',
        endsLocal: '2026-09-07T10:00:00',
        timezone: 'Africa/Casablanca',
        ruleId: null,
        isDetached: false
      }
    ]);
    mockedGetClassGroup.mockResolvedValue({
      id: GROUP_ID,
      organizationId: ORG,
      cohortId: CLASS_ID,
      kind: 'TP',
      name: 'TP B',
      position: 1,
      createdAt: '2026-09-05T00:00:00.000Z',
      updatedAt: null
    });
    mockedListTeachingProfiles.mockResolvedValue([{ profileId: TUTOR_ID }] as never);
    mockedCreateSeance.mockResolvedValue(buildSeance());

    const data = ZCreateSeance.parse({
      cohortId: CLASS_ID,
      groupId: GROUP_ID,
      subjectId: SUBJECT_ID,
      teacherProfileIds: [TUTOR_ID],
      room: 'Labo 1',
      startsLocal: '2026-09-07T08:00',
      endsLocal: '2026-09-07T10:00'
    });

    await expect(createSeanceService(ORG, STAFF_ID, data)).resolves.toBeTruthy();
  });
});

describe('deux créneaux sur la même heure ne se détruisent pas', () => {
  /** Le voisin du créneau, à un jour près de la première occurrence. */
  function neighbour(ruleId: string | null) {
    return {
      id: 'voisine',
      cohortId: CLASS_ID,
      cohortName: 'MPSI 1',
      type: 'tp',
      subjectId: SUBJECT_ID,
      subjectName: 'Physique',
      subjectShortName: 'Phys',
      teachers: [],
      groupId: null,
      groupName: null,
      room: 'B12',
      startsLocal: '2026-09-07T08:00:00',
      endsLocal: '2026-09-07T10:00:00',
      timezone: 'Africa/Casablanca',
      ruleId,
      isDetached: false
    };
  }

  const slot = {
    cohortId: CLASS_ID,
    subjectId: SUBJECT_ID,
    room: 'B12',
    startsOn: '2026-09-07',
    startsAtLocal: '08:00',
    endsAtLocal: '10:00',
    rrule: 'FREQ=WEEKLY;BYDAY=MO;UNTIL=20261005'
  };

  it("ne compte pas la séance d'une autre règle comme occupant le jour", async () => {
    // Le bug : régénérer une règle commence par supprimer ses propres séances,
    // puis saute les jours « déjà occupés ». Une séance voisine produite par une
    // autre règle y était comptée — donc l'occurrence n'était jamais réécrite,
    // et l'heure disparaissait en silence à la première édition.
    mockedCreateRule.mockResolvedValue(buildRule());
    mockedListSeances.mockResolvedValue([neighbour('une-autre-regle')]);

    const result = await createSeanceRuleService(ORG, STAFF_ID, ZCreateSeanceRule.parse(slot));

    // Les cinq lundis du 7 septembre au 5 octobre, aucun sauté.
    expect(result.created).toBe(5);
  });

  it('laisse une séance posée à la main occuper son jour, elle', async () => {
    // L'autre moitié de la garde, et elle tient toujours : une règle ne double
    // pas une heure que quelqu'un a posée de sa main.
    mockedCreateRule.mockResolvedValue(buildRule());
    mockedListSeances.mockResolvedValue([neighbour(null)]);

    const result = await createSeanceRuleService(ORG, STAFF_ID, ZCreateSeanceRule.parse(slot));

    // Quatre : le 7 septembre est déjà tenu par la séance posée à la main.
    expect(result.created).toBe(4);
  });
});

describe('une piece jointe tient a une date, pas a un creneau', () => {
  it("detache la seance en attachant, sinon la regeneration l'emporterait", async () => {
    // Editer une regle supprime ses occurrences futures non detachees et les
    // reecrit avec de nouveaux identifiants ; le `cascade` de la cle etrangere
    // emporterait la piece jointe. Corriger la salle d'un creneau ferait donc
    // disparaitre le sujet du lundi suivant, sans un mot.
    mockedGetSeance.mockResolvedValue(buildSeance({ isDetached: false }));
    vi.mocked(listSeanceAttachments).mockResolvedValue([]);
    vi.mocked(createSeanceAttachment).mockResolvedValue({ id: 'piece' } as never);
    mockedUpdateSeance.mockResolvedValue(buildSeance({ isDetached: true }));

    await createSeanceAttachmentService('77777777-7777-4777-8777-777777777777', ORG, SCOLARITE, {
      kind: 'link',
      title: 'Sujet',
      url: 'https://exemple.test/sujet.pdf'
    });

    expect(mockedUpdateSeance).toHaveBeenCalledWith(
      '77777777-7777-4777-8777-777777777777',
      expect.objectContaining({ isDetached: true })
    );
  });

  it("ne detache pas deux fois une seance qui l'est deja", async () => {
    mockedGetSeance.mockResolvedValue(buildSeance({ isDetached: true }));
    vi.mocked(listSeanceAttachments).mockResolvedValue([]);
    vi.mocked(createSeanceAttachment).mockResolvedValue({ id: 'piece' } as never);

    await createSeanceAttachmentService('77777777-7777-4777-8777-777777777777', ORG, SCOLARITE, {
      kind: 'link',
      title: 'Corrige',
      url: 'https://exemple.test/corrige.pdf'
    });

    expect(mockedUpdateSeance).not.toHaveBeenCalled();
  });
});
