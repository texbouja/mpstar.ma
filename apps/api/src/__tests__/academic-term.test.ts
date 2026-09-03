import { beforeEach, describe, expect, it, vi } from 'vitest';

import { ZCreateAcademicTerm, ZUpdateAcademicTerm } from '@cio/utils/validation/assessment';
import {
  createAcademicTerm,
  findOverlappingAcademicTerms,
  getAcademicTermById,
  listAcademicTerms,
  updateAcademicTerm
} from '@cio/db/queries/assessment';
import {
  createAcademicTermService,
  getCurrentAcademicTermService,
  updateAcademicTermService
} from '@api/services/assessment';
import type { TAcademicTerm } from '@cio/db/types';

// A term is the period a bulletin is drawn on. Two overlapping periods would
// count the same mark and the same absence twice, so the rule that keeps them
// apart is the one this file guards.
// See prd/scolarite/classes-seances-assiduite.md § 4.0 and § Invariants #12.

vi.mock('@cio/db/queries/assessment', () => ({
  listAcademicTerms: vi.fn(),
  getAcademicTermById: vi.fn(),
  findOverlappingAcademicTerms: vi.fn(),
  createAcademicTerm: vi.fn(),
  updateAcademicTerm: vi.fn(),
  deleteAcademicTerm: vi.fn()
}));

const mockedListAcademicTerms = vi.mocked(listAcademicTerms);
const mockedGetAcademicTermById = vi.mocked(getAcademicTermById);
const mockedFindOverlapping = vi.mocked(findOverlappingAcademicTerms);
const mockedCreateAcademicTerm = vi.mocked(createAcademicTerm);
const mockedUpdateAcademicTerm = vi.mocked(updateAcademicTerm);

const ORG = 'org-1';

function buildTerm(overrides: Partial<TAcademicTerm> = {}): TAcademicTerm {
  return {
    id: 'term-1',
    createdAt: '2026-09-01T00:00:00.000Z',
    updatedAt: null,
    organizationId: ORG,
    name: 'Trimestre 1',
    startsOn: '2026-09-01',
    endsOn: '2026-11-30',
    position: 0,
    ...overrides
  };
}

const TRIMESTRE_1 = buildTerm();
const TRIMESTRE_2 = buildTerm({ id: 'term-2', name: 'Trimestre 2', startsOn: '2026-12-01', endsOn: '2027-03-15' });
const TRIMESTRE_3 = buildTerm({ id: 'term-3', name: 'Trimestre 3', startsOn: '2027-03-16', endsOn: '2027-06-30' });

beforeEach(() => {
  vi.clearAllMocks();
  vi.useRealTimers();
});

describe('the dates go in pairs, and validation says so', () => {
  it('refuses a term that ends before it starts', () => {
    const result = ZCreateAcademicTerm.safeParse({
      name: 'Trimestre 1',
      startsOn: '2026-11-30',
      endsOn: '2026-09-01'
    });

    expect(result.success).toBe(false);
  });

  it('accepts a single-day term — the bounds are inclusive', () => {
    const result = ZCreateAcademicTerm.safeParse({
      name: 'Rattrapage',
      startsOn: '2026-09-01',
      endsOn: '2026-09-01'
    });

    expect(result.success).toBe(true);
  });

  it('requires both dates on an update, so the ordering rule always has two values', () => {
    const result = ZUpdateAcademicTerm.safeParse({ name: 'Trimestre 1 bis' });

    expect(result.success).toBe(false);
  });
});

describe('terms of one organization do not overlap', () => {
  it('lets three contiguous periods through', async () => {
    mockedFindOverlapping.mockResolvedValue([]);
    mockedListAcademicTerms.mockResolvedValue([TRIMESTRE_1, TRIMESTRE_2]);
    mockedCreateAcademicTerm.mockResolvedValue(TRIMESTRE_3);

    const created = await createAcademicTermService(ORG, {
      name: 'Trimestre 3',
      startsOn: '2027-03-16',
      endsOn: '2027-06-30'
    });

    expect(created).toEqual(TRIMESTRE_3);
    expect(mockedCreateAcademicTerm).toHaveBeenCalledWith(
      expect.objectContaining({ organizationId: ORG, position: 2 })
    );
  });

  it('refuses a period overlapping an existing one by a single day, and names it', async () => {
    mockedFindOverlapping.mockResolvedValue([TRIMESTRE_2]);

    await expect(
      createAcademicTermService(ORG, { name: 'Trimestre 3', startsOn: '2027-03-15', endsOn: '2027-06-30' })
    ).rejects.toThrow(/Trimestre 2/);

    expect(mockedCreateAcademicTerm).not.toHaveBeenCalled();
  });

  it('lets a term be edited without colliding with itself', async () => {
    mockedGetAcademicTermById.mockResolvedValue(TRIMESTRE_2);
    mockedFindOverlapping.mockResolvedValue([]);
    mockedUpdateAcademicTerm.mockResolvedValue(TRIMESTRE_2);

    await updateAcademicTermService('term-2', ORG, {
      name: 'Trimestre 2',
      startsOn: '2026-12-01',
      endsOn: '2027-03-20'
    });

    expect(mockedFindOverlapping).toHaveBeenCalledWith(ORG, '2026-12-01', '2027-03-20', 'term-2');
  });

  it('refuses to touch a term of another organization, as a 404', async () => {
    mockedGetAcademicTermById.mockResolvedValue(buildTerm({ organizationId: 'org-2' }));

    await expect(
      updateAcademicTermService('term-1', ORG, { startsOn: '2026-09-01', endsOn: '2026-11-30' })
    ).rejects.toMatchObject({ statusCode: 404, code: 'ACADEMIC_TERM_NOT_FOUND' });

    expect(mockedUpdateAcademicTerm).not.toHaveBeenCalled();
  });
});

describe('the current term is a fact the service owns', () => {
  it('is the period whose inclusive interval contains today', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-01T09:00:00.000Z'));
    mockedListAcademicTerms.mockResolvedValue([TRIMESTRE_1, TRIMESTRE_2, TRIMESTRE_3]);

    const current = await getCurrentAcademicTermService(ORG);

    expect(current?.id).toBe('term-2');
  });

  it('is null when no period contains today — not the first one, and not an exception', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-07-15T09:00:00.000Z'));
    mockedListAcademicTerms.mockResolvedValue([TRIMESTRE_1, TRIMESTRE_2, TRIMESTRE_3]);

    const current = await getCurrentAcademicTermService(ORG);

    expect(current).toBeNull();
  });

  it('is null when the organization has cut no term at all', async () => {
    mockedListAcademicTerms.mockResolvedValue([]);

    await expect(getCurrentAcademicTermService(ORG)).resolves.toBeNull();
  });
});
