import { describe, expect, it } from 'vitest';

import {
  assessmentsForCohort,
  assessmentsInTerm,
  readBulletin,
  type BulletinAssessment,
  type BulletinInput
} from '@cio/core/services/assessment/bulletin';

// The three readings of the ledger. Every one of them is bounded by a term
// (invariant 12), taken over harmonised marks (invariant 11), and recomputed on
// every read (invariant 9). A subject weight never enters a subject average
// (invariant 8) — a grid only intervenes in the general reading.
// See prd/scolarite/classes-seances-assiduite.md § 4.4.

const ELEVES = [
  { profileId: 'e1', studentName: 'Amine' },
  { profileId: 'e2', studentName: 'Basma' },
  { profileId: 'e3', studentName: 'Chaimae' }
];

function paper(overrides: Partial<BulletinAssessment> = {}): BulletinAssessment {
  return {
    id: 'ds-maths',
    title: 'DS maths',
    heldOn: '2026-10-05',
    coefficient: 3,
    pointsTotal: 20,
    harmonizedMin: null,
    harmonizedMax: null,
    subjectId: 'maths',
    subjectName: 'Mathématiques',
    cohortIds: ['mpsi-1'],
    ...overrides
  };
}

const DS_MATHS = paper();
const DS_PHYSIQUE = paper({
  id: 'ds-phys',
  title: 'DS physique',
  heldOn: '2026-11-10',
  coefficient: 2,
  subjectId: 'physique',
  subjectName: 'Physique'
});

const BASE: BulletinInput = {
  students: ELEVES,
  assessments: [DS_MATHS, DS_PHYSIQUE],
  results: [
    { assessmentId: 'ds-maths', profileId: 'e1', value: 16 },
    { assessmentId: 'ds-maths', profileId: 'e2', value: 8 },
    { assessmentId: 'ds-maths', profileId: 'e3', value: null },
    { assessmentId: 'ds-phys', profileId: 'e1', value: 12 },
    { assessmentId: 'ds-phys', profileId: 'e2', value: 14 },
    { assessmentId: 'ds-phys', profileId: 'e3', value: 10 }
  ],
  grid: null
};

describe('a term bounds every reading', () => {
  const TRIMESTRE_1 = { startsOn: '2026-09-01', endsOn: '2026-10-31' };

  it('keeps a paper held inside the period, bounds included', () => {
    const kept = assessmentsInTerm([DS_MATHS, DS_PHYSIQUE], TRIMESTRE_1);

    expect(kept.map((item) => item.id)).toEqual(['ds-maths']);
  });

  it('keeps a paper held on the very last day', () => {
    const kept = assessmentsInTerm([paper({ heldOn: '2026-10-31' })], TRIMESTRE_1);

    expect(kept).toHaveLength(1);
  });

  it('falls back to everything when no term is selected', () => {
    expect(assessmentsInTerm([DS_MATHS, DS_PHYSIQUE], null)).toHaveLength(2);
  });
});

describe('a class filter narrows who is read, not how a paper is harmonised', () => {
  it('keeps the papers that class sat', () => {
    const kept = assessmentsForCohort([DS_MATHS, paper({ id: 'autre', cohortIds: ['pcsi-1'] })], 'mpsi-1');

    expect(kept.map((item) => item.id)).toEqual(['ds-maths']);
  });

  it('keeps an unattached paper visible — it targets nobody, it is not hidden', () => {
    const kept = assessmentsForCohort([paper({ id: 'orphelin', cohortIds: [] })], 'mpsi-1');

    expect(kept).toHaveLength(1);
  });
});

describe('the per-paper reading gives three columns, never two', () => {
  it('carries the raw mark, the harmonised one and the rank together', () => {
    const { perAssessment } = readBulletin(BASE);
    const maths = perAssessment.find((item) => item.assessmentId === 'ds-maths');

    expect(maths?.rows[0]).toEqual({ profileId: 'e1', raw: 16, harmonized: 16, rank: 1 });
    expect(maths?.rows[1]).toEqual({ profileId: 'e2', raw: 8, harmonized: 8, rank: 2 });
  });

  it('leaves an absence without a mark and without a rank', () => {
    const { perAssessment } = readBulletin(BASE);
    const maths = perAssessment.find((item) => item.assessmentId === 'ds-maths');

    expect(maths?.rows[2]).toEqual({ profileId: 'e3', raw: null, harmonized: null, rank: null });
  });

  it('rescales a paper marked out of 107', () => {
    const input = {
      ...BASE,
      assessments: [paper({ pointsTotal: 107 })],
      results: [{ assessmentId: 'ds-maths', profileId: 'e1', value: 53.5 }]
    };

    const { perAssessment } = readBulletin(input);

    expect(perAssessment[0]?.rows[0]?.harmonized).toBeCloseTo(10);
  });
});

describe('a subject average uses the paper coefficients alone', () => {
  it('weights the papers of the subject, and nothing else', () => {
    const input = {
      ...BASE,
      assessments: [DS_MATHS, paper({ id: 'ds-maths-2', heldOn: '2026-11-20', coefficient: 1 })],
      results: [
        { assessmentId: 'ds-maths', profileId: 'e1', value: 16 },
        { assessmentId: 'ds-maths-2', profileId: 'e1', value: 8 }
      ]
    };

    const { perSubject } = readBulletin(input);
    const maths = perSubject.find((item) => item.subjectId === 'maths');

    expect(maths?.rows[0]?.average).toBeCloseTo((16 * 3 + 8 * 1) / 4);
  });

  it('averages a student on the papers they sat, never counting an absence as zero', () => {
    const { perSubject } = readBulletin(BASE);
    const maths = perSubject.find((item) => item.subjectId === 'maths');

    expect(maths?.rows[2]?.average).toBeNull();
  });

  it('ranks within the subject', () => {
    const { perSubject } = readBulletin(BASE);
    const physique = perSubject.find((item) => item.subjectId === 'physique');

    expect(physique?.rows.map((row) => row.rank)).toEqual([2, 1, 3]);
  });

  it('keeps an unattached paper readable, in a bucket of its own placed last', () => {
    const input = { ...BASE, assessments: [DS_MATHS, paper({ id: 'orphelin', subjectId: null, subjectName: null })] };
    const { perSubject } = readBulletin(input);

    expect(perSubject.at(-1)?.subjectId).toBeNull();
  });

  it('gives the class average of the subject', () => {
    const { perSubject } = readBulletin(BASE);
    const physique = perSubject.find((item) => item.subjectId === 'physique');

    expect(physique?.classAverage).toBeCloseTo((12 + 14 + 10) / 3);
  });
});

describe('the general reading exists only with a grid', () => {
  const GRILLE = { id: 'cnc-mp', name: 'CNC — MP', entries: [{ subjectId: 'maths', coefficient: 7 }] };

  it('is null when no grid was chosen — no default, no official grid', () => {
    expect(readBulletin(BASE).general).toBeNull();
  });

  it('excludes a subject absent from the grid rather than weighting it zero', () => {
    const { general, perSubject } = readBulletin({ ...BASE, grid: GRILLE });
    const mathsAverage = perSubject.find((item) => item.subjectId === 'maths')?.rows[0]?.average;

    // Physique carries no weight in this grid: the general average is the maths
    // one alone, not a mean dragged down by a zero.
    expect(general?.rows[0]?.average).toBeCloseTo(mathsAverage!);
  });

  it('weights the subjects the grid does carry', () => {
    const grid = {
      id: 'interne',
      name: 'Bourses internes',
      entries: [
        { subjectId: 'maths', coefficient: 7 },
        { subjectId: 'physique', coefficient: 3 }
      ]
    };

    const { general } = readBulletin({ ...BASE, grid });

    expect(general?.rows[0]?.average).toBeCloseTo((16 * 7 + 12 * 3) / 10);
  });

  it('ranks the class generally, and names the grid it used', () => {
    const { general } = readBulletin({ ...BASE, grid: GRILLE });

    expect(general?.gridName).toBe('CNC — MP');
    expect(general?.rows.map((row) => row.rank)).toEqual([1, 2, null]);
  });
});

describe('nothing is frozen — a réclamation moves the whole class', () => {
  it('recomputes every harmonised mark when one raw mark changes', () => {
    const harmonise = { harmonizedMin: 5, harmonizedMax: 18 };
    const input = {
      ...BASE,
      assessments: [paper({ pointsTotal: 107, ...harmonise })],
      results: [
        { assessmentId: 'ds-maths', profileId: 'e1', value: 96 },
        { assessmentId: 'ds-maths', profileId: 'e2', value: 53 },
        { assessmentId: 'ds-maths', profileId: 'e3', value: 21 }
      ]
    };

    const before = readBulletin(input).perAssessment[0]!.rows.map((row) => row.harmonized);

    const after = readBulletin({
      ...input,
      results: input.results.map((result) => (result.profileId === 'e1' ? { ...result, value: 103 } : result))
    }).perAssessment[0]!.rows.map((row) => row.harmonized);

    // The top copy gained points, so the spread widened and every middle mark
    // moved with it — the proof that nothing was persisted.
    expect(after[1]).not.toBeCloseTo(before[1]!);
    expect(after[0]).toBeCloseTo(18);
    expect(after[2]).toBeCloseTo(5);
  });
});
