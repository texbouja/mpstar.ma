import { beforeEach, describe, expect, it, vi } from 'vitest';

import { ROLE } from '@cio/utils/constants';
import { ZCreateAssessment, ZUpdateAssessment } from '@cio/utils/validation/assessment';
import {
  createAssessment,
  getAssessmentInOrg,
  listAssessmentsByOrg,
  listCohortsForAssessments,
  listSubjects,
  setAssessmentCohorts,
  updateAssessment
} from '@cio/db/queries/assessment';
import { getCohortsByOrg, listCohortIdsForTeacher } from '@cio/db/queries/cohort';
import { createAssessmentService, listAssessmentsService, updateAssessmentService } from '@api/services/assessment';
import type { TAssessment, TSubject } from '@cio/db/types';

// An assessment has two axes: the subject it belongs to, and the classes that
// sat it. The second is a link table and never a column — in a centre every
// class of one niveau sits the same DS on a common slot.
// See prd/scolarite/classes-seances-assiduite.md § 4.2.

vi.mock('@cio/db/queries/assessment', () => ({
  createAssessment: vi.fn(),
  updateAssessment: vi.fn(),
  getAssessmentInOrg: vi.fn(),
  listAssessmentsByOrg: vi.fn(),
  listCohortsForAssessments: vi.fn(),
  listOrgResultsWithStudent: vi.fn(),
  listResultsByAssessmentWithStudent: vi.fn(),
  listSubjects: vi.fn(),
  setAssessmentCohorts: vi.fn(),
  upsertResults: vi.fn()
}));

vi.mock('@cio/db/queries/cohort', () => ({
  getCohortsByOrg: vi.fn(),
  listCohortIdsForTeacher: vi.fn()
}));

const mockedCreateAssessment = vi.mocked(createAssessment);
const mockedUpdateAssessment = vi.mocked(updateAssessment);
const mockedGetAssessmentInOrg = vi.mocked(getAssessmentInOrg);
const mockedListAssessmentsByOrg = vi.mocked(listAssessmentsByOrg);
const mockedListCohortsForAssessments = vi.mocked(listCohortsForAssessments);
const mockedListSubjects = vi.mocked(listSubjects);
const mockedSetAssessmentCohorts = vi.mocked(setAssessmentCohorts);
const mockedGetCohortsByOrg = vi.mocked(getCohortsByOrg);
const mockedListCohortIdsForTeacher = vi.mocked(listCohortIdsForTeacher);

/** The scolarité reads the whole ledger — the portée of a TUTOR is tested in `ledger-read-scope.test.ts`. */
const STAFF_VIEWER = { profileId: 'staff-1', roleId: ROLE.STAFF };

const ORG = 'org-1';
const AUTEUR = 'profile-1';
const MATHS: TSubject = {
  id: 'subject-maths',
  createdAt: '2026-09-01T00:00:00.000Z',
  updatedAt: null,
  organizationId: ORG,
  name: 'Mathématiques',
  shortName: 'Maths',
  position: 0
};

const DS: TAssessment = {
  id: 'assessment-1',
  createdAt: '2026-09-01T00:00:00.000Z',
  updatedAt: null,
  organizationId: ORG,
  kind: 'DS',
  title: 'DS n°1',
  heldOn: '2026-09-20',
  coefficient: 3,
  scheme: 1,
  isAnonymous: false,
  subjectId: 'subject-maths',
  pointsTotal: 20,
  harmonizedMin: null,
  harmonizedMax: null,
  createdByProfileId: AUTEUR
};

const CLASSES = [
  { id: 'mpsi-1', name: 'MPSI 1', niveau: 'MPSI' },
  { id: 'mpsi-2', name: 'MPSI 2', niveau: 'MPSI' },
  { id: 'pcsi-1', name: 'PCSI 1', niveau: 'PCSI' }
];

beforeEach(() => {
  vi.clearAllMocks();
  mockedListSubjects.mockResolvedValue([MATHS]);
  mockedGetCohortsByOrg.mockResolvedValue(CLASSES as never);
  mockedCreateAssessment.mockResolvedValue(DS);
  mockedUpdateAssessment.mockResolvedValue(DS);
  mockedGetAssessmentInOrg.mockResolvedValue(DS);
});

// The shape the service receives: validated output, so the Zod defaults are
// already applied — `pointsTotal` among them.
const BASE = {
  kind: 'DS' as const,
  title: 'DS n°1',
  heldOn: '2026-09-20',
  coefficient: 3,
  scheme: 1 as const,
  isAnonymous: false,
  pointsTotal: 20
};

describe('a paper targets a set of classes, never a single one', () => {
  it('accepts several classes — the DS commun', async () => {
    await createAssessmentService(ORG, AUTEUR, { ...BASE, subjectId: MATHS.id, cohortIds: ['mpsi-1', 'mpsi-2'] });

    expect(mockedSetAssessmentCohorts).toHaveBeenCalledWith('assessment-1', ['mpsi-1', 'mpsi-2']);
  });

  it('accepts none — a paper can be planned before its audience is settled', () => {
    const parsed = ZCreateAssessment.safeParse({ ...BASE, cohortIds: [] });

    expect(parsed.success).toBe(true);
  });

  it('leaves the classes untouched when the update does not mention them', async () => {
    await updateAssessmentService('assessment-1', ORG, { title: 'DS n°1 bis' });

    expect(mockedSetAssessmentCohorts).not.toHaveBeenCalled();
  });

  it('clears the classes on an explicit empty array', async () => {
    await updateAssessmentService('assessment-1', ORG, { cohortIds: [] });

    expect(mockedSetAssessmentCohorts).toHaveBeenCalledWith('assessment-1', []);
  });

  it('refuses a class of another organization, and never writes', async () => {
    await expect(
      createAssessmentService(ORG, AUTEUR, { ...BASE, cohortIds: ['mpsi-1', 'classe-etrangere'] })
    ).rejects.toMatchObject({ statusCode: 404, field: 'cohortIds' });

    expect(mockedCreateAssessment).not.toHaveBeenCalled();
    expect(mockedSetAssessmentCohorts).not.toHaveBeenCalled();
  });
});

describe('the subject is optional in the schema and checked in the organization', () => {
  it('accepts a null — assessments predate the subject table', () => {
    const parsed = ZCreateAssessment.safeParse({ ...BASE, subjectId: null });

    expect(parsed.success).toBe(true);
  });

  it('refuses a subject of another organization', async () => {
    await expect(
      createAssessmentService(ORG, AUTEUR, { ...BASE, subjectId: '11111111-1111-4111-8111-111111111111' })
    ).rejects.toMatchObject({ statusCode: 404, field: 'subjectId' });

    expect(mockedCreateAssessment).not.toHaveBeenCalled();
  });

  it('clears the subject when the update carries an explicit null', async () => {
    await updateAssessmentService('assessment-1', ORG, { subjectId: null });

    expect(mockedUpdateAssessment).toHaveBeenCalledWith('assessment-1', { subjectId: null });
  });

  it('leaves the subject alone when the update omits it', async () => {
    await updateAssessmentService('assessment-1', ORG, { title: 'Autre titre' });

    expect(mockedUpdateAssessment).toHaveBeenCalledWith('assessment-1', { title: 'Autre titre' });
  });

  it('refuses a subject id that is not a uuid, in validation', () => {
    expect(ZUpdateAssessment.safeParse({ subjectId: 'maths' }).success).toBe(false);
  });
});

describe('the list carries both axes, resolved once', () => {
  it('joins the subject name and the classes onto each row', async () => {
    mockedListAssessmentsByOrg.mockResolvedValue([DS]);
    mockedListCohortsForAssessments.mockResolvedValue(
      new Map([['assessment-1', [{ cohortId: 'mpsi-1', name: 'MPSI 1', niveau: 'MPSI' }]]])
    );

    const [row] = await listAssessmentsService(ORG, STAFF_VIEWER);

    expect(row?.subjectName).toBe('Mathématiques');
    expect(row?.cohorts).toEqual([{ cohortId: 'mpsi-1', name: 'MPSI 1', niveau: 'MPSI' }]);
  });

  it('leaves an unattached paper with a null subject and no class, not an error', async () => {
    mockedListAssessmentsByOrg.mockResolvedValue([{ ...DS, subjectId: null }]);
    mockedListCohortsForAssessments.mockResolvedValue(new Map());

    const [row] = await listAssessmentsService(ORG, STAFF_VIEWER);

    expect(row?.subjectName).toBeNull();
    expect(row?.cohorts).toEqual([]);
  });
});
