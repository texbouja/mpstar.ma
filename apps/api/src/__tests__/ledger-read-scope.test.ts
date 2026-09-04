import { beforeEach, describe, expect, it, vi } from 'vitest';

import { CAPABILITY, ROLE, hasCapability } from '@cio/utils/constants';
import {
  createAssessmentMessage,
  deleteAssessmentMessage,
  getAssessmentInOrg,
  getAssessmentMessage,
  listAssessmentMessages,
  listAssessmentsByOrg,
  listCohortsForAssessments,
  listOrgResultsWithStudent,
  listResultsByAssessmentWithStudent,
  listSubjects
} from '@cio/db/queries/assessment';
import { listClassesByOrg, listCohortIdsForTeacher } from '@cio/db/queries/cohort';
import {
  deleteAssessmentMessageService,
  getAssessmentLedgerService,
  getBulletinService,
  listAssessmentResultsService,
  listAssessmentsService,
  listReadableClassesService,
  postAssessmentMessageService
} from '@api/services/assessment';
import type { TAssessment } from '@cio/db/types';

// The doctrine reversed on 4 September 2026: the service saisit, the teacher
// reads — and reads only the classes `class_teacher` gives him. This file is
// the pin: if someone hands the write back to a TUTOR, or lets him read a class
// he does not hold, it fails here.
// See prd/scolarite/classes-seances-assiduite.md § Lot 4ter.

vi.mock('@cio/db/queries/assessment', () => ({
  listAssessmentsByOrg: vi.fn(),
  listCohortsForAssessments: vi.fn(),
  listSubjects: vi.fn(),
  listOrgResultsWithStudent: vi.fn(),
  listResultsByAssessmentWithStudent: vi.fn(),
  listStudentsInCohorts: vi.fn(),
  listProfileIdsInCohorts: vi.fn(),
  getAssessmentInOrg: vi.fn(),
  createAssessment: vi.fn(),
  updateAssessment: vi.fn(),
  deleteAssessment: vi.fn(),
  setAssessmentCohorts: vi.fn(),
  upsertResults: vi.fn(),
  getAcademicTermById: vi.fn(),
  getCoefficientGridById: vi.fn(),
  listCoefficientGridEntries: vi.fn(),
  listAssessmentMessages: vi.fn(),
  createAssessmentMessage: vi.fn(),
  getAssessmentMessage: vi.fn(),
  deleteAssessmentMessage: vi.fn()
}));

vi.mock('@cio/db/queries/cohort', () => ({
  listCohortIdsForTeacher: vi.fn(),
  listClassesByOrg: vi.fn(),
  getCohortsByOrg: vi.fn(),
  getCohortMembers: vi.fn()
}));

const mockedListAssessmentsByOrg = vi.mocked(listAssessmentsByOrg);
const mockedListCohortsForAssessments = vi.mocked(listCohortsForAssessments);
const mockedListSubjects = vi.mocked(listSubjects);
const mockedListOrgResults = vi.mocked(listOrgResultsWithStudent);
const mockedListResultsByAssessment = vi.mocked(listResultsByAssessmentWithStudent);
const mockedGetAssessmentInOrg = vi.mocked(getAssessmentInOrg);
const mockedListCohortIdsForTeacher = vi.mocked(listCohortIdsForTeacher);
const mockedListClassesByOrg = vi.mocked(listClassesByOrg);
const mockedListAssessmentMessages = vi.mocked(listAssessmentMessages);
const mockedCreateAssessmentMessage = vi.mocked(createAssessmentMessage);
const mockedGetAssessmentMessage = vi.mocked(getAssessmentMessage);
const mockedDeleteAssessmentMessage = vi.mocked(deleteAssessmentMessage);

const ORG = 'org-1';
const HIS_CLASS = 'mpsi-1';
const OTHER_CLASS = 'pcsi-1';

const TEACHER = { profileId: 'tutor-1', roleId: ROLE.TUTOR };
const SCOLARITE = { profileId: 'staff-1', roleId: ROLE.STAFF };

function buildAssessment(id: string): TAssessment {
  return {
    id,
    organizationId: ORG,
    kind: 'DS',
    title: `DS ${id}`,
    heldOn: '2026-10-12',
    coefficient: 4,
    scheme: 1,
    isAnonymous: false,
    pointsTotal: 20,
    harmonizedMin: null,
    harmonizedMax: null,
    subjectId: null,
    createdByProfileId: 'staff-1',
    createdAt: '2026-09-01T00:00:00.000Z',
    updatedAt: null
  } as TAssessment;
}

/** Three papers: one for his class, one for another, one attached to no class at all. */
function seedThreePapers() {
  mockedListAssessmentsByOrg.mockResolvedValue([
    buildAssessment('his'),
    buildAssessment('theirs'),
    buildAssessment('orphan')
  ]);
  mockedListCohortsForAssessments.mockResolvedValue(
    new Map([
      ['his', [{ cohortId: HIS_CLASS, name: 'MPSI 1', niveau: 'MPSI' }]],
      ['theirs', [{ cohortId: OTHER_CLASS, name: 'PCSI 1', niveau: 'PCSI' }]]
    ])
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  mockedListSubjects.mockResolvedValue([]);
  mockedListOrgResults.mockResolvedValue([]);
  mockedListCohortIdsForTeacher.mockResolvedValue([HIS_CLASS]);
  mockedListAssessmentMessages.mockResolvedValue([]);
  mockedCreateAssessmentMessage.mockResolvedValue('message-1');
});

/** Opens `his` as a paper of his class, so the thread tests read the same portée. */
function seedHisPaper() {
  mockedGetAssessmentInOrg.mockResolvedValue(buildAssessment('his'));
  mockedListCohortsForAssessments.mockResolvedValue(
    new Map([['his', [{ cohortId: HIS_CLASS, name: 'MPSI 1', niveau: 'MPSI' }]]])
  );
}

describe('who writes a mark, and who only reads', () => {
  it('gives the pen to the scolarité, in both schemes', () => {
    expect(hasCapability(ROLE.ADMIN, CAPABILITY.ASSESSMENT_RESULT_WRITE)).toBe(true);
    expect(hasCapability(ROLE.STAFF, CAPABILITY.ASSESSMENT_RESULT_WRITE)).toBe(true);
  });

  it('takes it from the TUTOR — under anonymity he does not know whose copy he holds', () => {
    expect(hasCapability(ROLE.TUTOR, CAPABILITY.ASSESSMENT_RESULT_WRITE)).toBe(false);
  });

  it('leaves him the reading, so removing the pen does not blind him', () => {
    expect(hasCapability(ROLE.TUTOR, CAPABILITY.ASSESSMENT_READ)).toBe(true);
    expect(hasCapability(ROLE.STAFF, CAPABILITY.ASSESSMENT_READ)).toBe(true);
    expect(hasCapability(ROLE.ADMIN, CAPABILITY.ASSESSMENT_READ)).toBe(true);
    expect(hasCapability(ROLE.STUDENT, CAPABILITY.ASSESSMENT_READ)).toBe(false);
  });
});

describe('the portée of a teacher over the ledger', () => {
  it('lists the papers of his classes, and only those', async () => {
    seedThreePapers();

    const rows = await listAssessmentsService(ORG, TEACHER);

    expect(rows.map((row) => row.id)).toEqual(['his']);
  });

  it('hides a paper attached to no class from him, and shows it to the scolarité', async () => {
    seedThreePapers();

    const forTeacher = await listAssessmentsService(ORG, TEACHER);
    expect(forTeacher.map((row) => row.id)).not.toContain('orphan');

    const forScolarite = await listAssessmentsService(ORG, SCOLARITE);
    expect(forScolarite.map((row) => row.id)).toEqual(['his', 'theirs', 'orphan']);
    expect(mockedListCohortIdsForTeacher).not.toHaveBeenCalledWith('staff-1', ORG);
  });

  it('shows him nothing when he holds no class', async () => {
    seedThreePapers();
    mockedListCohortIdsForTeacher.mockResolvedValue([]);

    const rows = await listAssessmentsService(ORG, TEACHER);

    expect(rows).toEqual([]);
  });

  it('drops the marks of the papers he cannot see from the ledger', async () => {
    seedThreePapers();
    mockedListOrgResults.mockResolvedValue([
      { assessmentId: 'his', profileId: 'p1', value: 14, studentName: 'Amina' },
      { assessmentId: 'theirs', profileId: 'p2', value: 9, studentName: 'Zoé' }
    ] as never);

    const ledger = await getAssessmentLedgerService(ORG, TEACHER);

    expect(ledger.assessments.map((row) => row.id)).toEqual(['his']);
    expect(ledger.results.map((row) => row.assessmentId)).toEqual(['his']);
  });

  it('answers not found — never forbidden — on the marks of a class he does not hold', async () => {
    mockedGetAssessmentInOrg.mockResolvedValue(buildAssessment('theirs'));
    mockedListCohortsForAssessments.mockResolvedValue(
      new Map([['theirs', [{ cohortId: OTHER_CLASS, name: 'PCSI 1', niveau: 'PCSI' }]]])
    );

    await expect(listAssessmentResultsService('theirs', ORG, TEACHER)).rejects.toMatchObject({
      code: 'ASSESSMENT_NOT_FOUND',
      statusCode: 404
    });

    expect(mockedListResultsByAssessment).not.toHaveBeenCalled();
  });

  it('reads the marks of his own class', async () => {
    mockedGetAssessmentInOrg.mockResolvedValue(buildAssessment('his'));
    mockedListCohortsForAssessments.mockResolvedValue(
      new Map([['his', [{ cohortId: HIS_CLASS, name: 'MPSI 1', niveau: 'MPSI' }]]])
    );
    mockedListResultsByAssessment.mockResolvedValue([]);

    await expect(listAssessmentResultsService('his', ORG, TEACHER)).resolves.toEqual([]);
  });

  it('refuses a bulletin drawn on a class he does not hold, before reading anything', async () => {
    await expect(getBulletinService(ORG, { cohortId: OTHER_CLASS }, TEACHER)).rejects.toMatchObject({
      code: 'CLASS_NOT_FOUND',
      statusCode: 404
    });

    expect(mockedListAssessmentsByOrg).not.toHaveBeenCalled();
  });
});

// What a teacher does instead of correcting: he writes on the paper, and the
// scolarité acts. The thread is the whole workflow — no state, no queue.
describe('the thread carried by a paper', () => {
  it('lets a teacher write on a paper of his class, and stamps him as the author', async () => {
    seedHisPaper();

    await postAssessmentMessageService('his', ORG, TEACHER, { content: 'La copie 12 vaut 14, pas 4.' });

    expect(mockedCreateAssessmentMessage).toHaveBeenCalledWith({
      assessmentId: 'his',
      authorProfileId: 'tutor-1',
      content: 'La copie 12 vaut 14, pas 4.'
    });
  });

  it('refuses a paper outside his classes, as not found', async () => {
    mockedGetAssessmentInOrg.mockResolvedValue(buildAssessment('theirs'));
    mockedListCohortsForAssessments.mockResolvedValue(
      new Map([['theirs', [{ cohortId: OTHER_CLASS, name: 'PCSI 1', niveau: 'PCSI' }]]])
    );

    await expect(postAssessmentMessageService('theirs', ORG, TEACHER, { content: 'Bonjour' })).rejects.toMatchObject({
      code: 'ASSESSMENT_NOT_FOUND',
      statusCode: 404
    });

    expect(mockedCreateAssessmentMessage).not.toHaveBeenCalled();
  });

  it('lets the author take his own message back', async () => {
    seedHisPaper();
    mockedGetAssessmentMessage.mockResolvedValue({ id: 'message-1', authorProfileId: 'tutor-1' });

    await deleteAssessmentMessageService('his', ORG, TEACHER, 'message-1');

    expect(mockedDeleteAssessmentMessage).toHaveBeenCalledWith('message-1');
  });

  it('refuses to erase what someone else wrote, even to the scolarité', async () => {
    seedHisPaper();
    mockedGetAssessmentMessage.mockResolvedValue({ id: 'message-1', authorProfileId: 'tutor-1' });

    await expect(deleteAssessmentMessageService('his', ORG, SCOLARITE, 'message-1')).rejects.toMatchObject({
      code: 'ASSESSMENT_MESSAGE_NOT_AUTHOR',
      statusCode: 403
    });

    expect(mockedDeleteAssessmentMessage).not.toHaveBeenCalled();
  });
});

// Every class filter of the section reads this list. Offering a class the
// bulletin would refuse is worse than offering fewer.
describe('the classes a filter may offer', () => {
  beforeEach(() => {
    mockedListClassesByOrg.mockResolvedValue([
      { id: HIS_CLASS, name: 'MPSI 1', niveau: 'MPSI', studentCount: 42 },
      { id: OTHER_CLASS, name: 'PCSI 1', niveau: 'PCSI', studentCount: 38 }
    ]);
  });

  it('offers a teacher his classes only', async () => {
    const classes = await listReadableClassesService(ORG, TEACHER);

    expect(classes.map((klass) => klass.id)).toEqual([HIS_CLASS]);
  });

  it('offers the scolarité every class of the organization', async () => {
    const classes = await listReadableClassesService(ORG, SCOLARITE);

    expect(classes.map((klass) => klass.id)).toEqual([HIS_CLASS, OTHER_CLASS]);
  });
});
