import { beforeEach, describe, expect, it, vi } from 'vitest';

import { ZCreateSubject } from '@cio/utils/validation/assessment';
import {
  createSubject,
  getSubjectById,
  listSubjects,
  listSubjectsByIds,
  reorderSubjects,
  updateSubject
} from '@cio/db/queries/assessment';
import { createSubjectService, reorderSubjectsService, updateSubjectService } from '@api/services/assessment';
import type { TSubject } from '@cio/db/types';

// The subjects an organization teaches. Two rules are worth a test: a name is
// unique within the organization, and a reorder must name every row exactly
// once — a partial list would leave the omitted rows on positions that collide
// with the moved ones, and the next read would order them arbitrarily.
// See prd/scolarite/classes-seances-assiduite.md § 4.1.

vi.mock('@cio/db/queries/assessment', () => ({
  listSubjects: vi.fn(),
  getSubjectById: vi.fn(),
  listSubjectsByIds: vi.fn(),
  createSubject: vi.fn(),
  updateSubject: vi.fn(),
  deleteSubject: vi.fn(),
  reorderSubjects: vi.fn()
}));

const mockedListSubjects = vi.mocked(listSubjects);
const mockedGetSubjectById = vi.mocked(getSubjectById);
const mockedListSubjectsByIds = vi.mocked(listSubjectsByIds);
const mockedCreateSubject = vi.mocked(createSubject);
const mockedUpdateSubject = vi.mocked(updateSubject);
const mockedReorderSubjects = vi.mocked(reorderSubjects);

const ORG = 'org-1';

function buildSubject(overrides: Partial<TSubject> = {}): TSubject {
  return {
    id: 'subject-1',
    createdAt: '2026-09-01T00:00:00.000Z',
    updatedAt: null,
    organizationId: ORG,
    name: 'Mathématiques',
    shortName: 'Maths',
    position: 0,
    ...overrides
  };
}

const MATHS = buildSubject();
const PHYSIQUE = buildSubject({ id: 'subject-2', name: 'Physique', shortName: 'Phys', position: 1 });
const ANGLAIS = buildSubject({ id: 'subject-3', name: 'Anglais', shortName: 'Ang', position: 2 });
const ALL = [MATHS, PHYSIQUE, ANGLAIS];

beforeEach(() => {
  vi.clearAllMocks();
});

describe('a subject carries a name and a timetable label', () => {
  it('refuses an empty short name — the grid cell needs something to show', () => {
    const result = ZCreateSubject.safeParse({ name: 'Mathématiques', shortName: '' });

    expect(result.success).toBe(false);
  });

  it('appends at the end of the list', async () => {
    mockedListSubjects.mockResolvedValue([MATHS, PHYSIQUE]);
    mockedCreateSubject.mockResolvedValue(ANGLAIS);

    await createSubjectService(ORG, { name: 'Anglais', shortName: 'Ang' });

    expect(mockedCreateSubject).toHaveBeenCalledWith(expect.objectContaining({ position: 2, organizationId: ORG }));
  });

  it('trims the name, so " Maths " and "Maths" are not two subjects', async () => {
    mockedListSubjects.mockResolvedValue([]);
    mockedCreateSubject.mockResolvedValue(MATHS);

    await createSubjectService(ORG, { name: '  Mathématiques  ', shortName: '  Maths  ' });

    expect(mockedCreateSubject).toHaveBeenCalledWith(
      expect.objectContaining({ name: 'Mathématiques', shortName: 'Maths' })
    );
  });

  it('refuses a duplicate name, naming the field', async () => {
    mockedListSubjects.mockResolvedValue(ALL);

    await expect(createSubjectService(ORG, { name: 'Physique', shortName: 'Ph' })).rejects.toMatchObject({
      statusCode: 409,
      field: 'name'
    });

    expect(mockedCreateSubject).not.toHaveBeenCalled();
  });

  it('lets a subject keep its own name while being renamed on the short label', async () => {
    mockedGetSubjectById.mockResolvedValue(PHYSIQUE);
    mockedListSubjects.mockResolvedValue(ALL);
    mockedUpdateSubject.mockResolvedValue(PHYSIQUE);

    await updateSubjectService('subject-2', ORG, { name: 'Physique', shortName: 'Physique-Chimie' });

    expect(mockedUpdateSubject).toHaveBeenCalledWith('subject-2', {
      name: 'Physique',
      shortName: 'Physique-Chimie'
    });
  });

  it('refuses to touch a subject of another organization, as a 404', async () => {
    mockedGetSubjectById.mockResolvedValue(buildSubject({ organizationId: 'org-2' }));

    await expect(updateSubjectService('subject-1', ORG, { name: 'Autre' })).rejects.toMatchObject({
      statusCode: 404
    });
  });
});

describe('a reorder names every subject exactly once', () => {
  it('accepts a complete permutation', async () => {
    mockedListSubjects.mockResolvedValue(ALL);
    mockedListSubjectsByIds.mockResolvedValue(ALL);

    await reorderSubjectsService(ORG, { subjectIds: ['subject-3', 'subject-1', 'subject-2'] });

    expect(mockedReorderSubjects).toHaveBeenCalledWith(['subject-3', 'subject-1', 'subject-2']);
  });

  it('refuses a partial list — the omitted rows would collide on their positions', async () => {
    mockedListSubjects.mockResolvedValue(ALL);
    mockedListSubjectsByIds.mockResolvedValue([MATHS, PHYSIQUE]);

    await expect(reorderSubjectsService(ORG, { subjectIds: ['subject-2', 'subject-1'] })).rejects.toMatchObject({
      statusCode: 400
    });

    expect(mockedReorderSubjects).not.toHaveBeenCalled();
  });

  it('refuses a list naming the same subject twice', async () => {
    mockedListSubjects.mockResolvedValue(ALL);
    mockedListSubjectsByIds.mockResolvedValue(ALL);

    await expect(
      reorderSubjectsService(ORG, { subjectIds: ['subject-1', 'subject-1', 'subject-2'] })
    ).rejects.toMatchObject({ statusCode: 400 });

    expect(mockedReorderSubjects).not.toHaveBeenCalled();
  });

  it("refuses a list carrying another organization's subject", async () => {
    mockedListSubjects.mockResolvedValue(ALL);
    mockedListSubjectsByIds.mockResolvedValue([MATHS, PHYSIQUE]);

    await expect(
      reorderSubjectsService(ORG, { subjectIds: ['subject-1', 'subject-2', 'subject-etranger'] })
    ).rejects.toMatchObject({ statusCode: 400 });

    expect(mockedReorderSubjects).not.toHaveBeenCalled();
  });
});
