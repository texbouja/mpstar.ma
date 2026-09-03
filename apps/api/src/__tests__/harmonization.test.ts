import { describe, expect, it } from 'vitest';

import {
  harmonizeMark,
  harmonizeMarks,
  rankMarks,
  rawMarkRange,
  weightedAverage
} from '@cio/core/services/assessment/harmonization';
import { ZCreateAssessment, ZReportResults, ZUpdateAssessment } from '@cio/utils/validation/assessment';

// Harmonisation brings a paper's raw marks onto 20. The invariant that matters
// is #10: for one paper, the ranking on harmonised marks is identical to the
// ranking on raw ones — ties included. Nothing here is ever persisted.
// See prd/scolarite/classes-seances-assiduite.md § 4.7.

const SUR_107 = { pointsTotal: 107, harmonizedMin: null, harmonizedMax: null };
const SUR_107_HARMONISE = { pointsTotal: 107, harmonizedMin: 5, harmonizedMax: 18 };

describe('without targets, harmonising is only rescaling', () => {
  it('brings a mark out of 107 onto 20', () => {
    expect(harmonizeMark(107, SUR_107, { min: 0, max: 107 })).toBeCloseTo(20);
    expect(harmonizeMark(53.5, SUR_107, { min: 0, max: 107 })).toBeCloseTo(10);
  });

  it('leaves a paper already out of 20 untouched — today behaviour is a special case', () => {
    const params = { pointsTotal: 20, harmonizedMin: null, harmonizedMax: null };

    expect(harmonizeMark(13, params, { min: 4, max: 17 })).toBeCloseTo(13);
  });

  it('never divides by a zero total', () => {
    expect(harmonizeMark(12, { pointsTotal: 0, harmonizedMin: null, harmonizedMax: null }, null)).toBe(0);
  });
});

describe('with targets, the extremes land on them', () => {
  const BRUTES = [21, 53, 96, null, 74];

  it('puts the lowest copy on the low target and the highest on the high one', () => {
    const harmonized = harmonizeMarks(BRUTES, SUR_107_HARMONISE);

    expect(harmonized[0]).toBeCloseTo(5);
    expect(harmonized[2]).toBeCloseTo(18);
  });

  it('leaves an absence null — it is not the lowest mark', () => {
    const harmonized = harmonizeMarks(BRUTES, SUR_107_HARMONISE);

    expect(harmonized[3]).toBeNull();
  });

  it('excludes absences from the observed extremes', () => {
    expect(rawMarkRange([null, 21, 96, null])).toEqual({ min: 21, max: 96 });
    expect(rawMarkRange([null, null])).toBeNull();
  });
});

describe('invariant 10 — harmonising preserves the order', () => {
  const BRUTES = [21, 53, 96, null, 74, 53];

  it('ranks the class identically before and after, ties included', () => {
    const rawRanks = rankMarks(BRUTES);
    const harmonizedRanks = rankMarks(harmonizeMarks(BRUTES, SUR_107_HARMONISE));

    expect(harmonizedRanks).toEqual(rawRanks);
  });

  it('holds for the plain rescaling too', () => {
    const rawRanks = rankMarks(BRUTES);
    const harmonizedRanks = rankMarks(harmonizeMarks(BRUTES, SUR_107));

    expect(harmonizedRanks).toEqual(rawRanks);
  });

  it('gives two equal copies the same rank, and the next one the following number', () => {
    expect(rankMarks([96, 53, 53, 21])).toEqual([1, 2, 2, 3]);
  });

  it('gives an absence no rank at all — never last', () => {
    expect(rankMarks([96, null, 21])).toEqual([1, null, 2]);
  });
});

describe('the degenerate cases fall back, they do not explode', () => {
  it('rescales when every copy carries the same raw mark', () => {
    const harmonized = harmonizeMarks([53, 53, 53], SUR_107_HARMONISE);

    for (const value of harmonized) {
      expect(value).toBeCloseTo((53 * 20) / 107);
      expect(Number.isNaN(value)).toBe(false);
    }
  });

  it('rescales when a single copy was handed in', () => {
    const harmonized = harmonizeMarks([null, 53, null], SUR_107_HARMONISE);

    expect(harmonized[1]).toBeCloseTo((53 * 20) / 107);
  });

  it('answers an empty paper without throwing', () => {
    expect(harmonizeMarks([null, null], SUR_107_HARMONISE)).toEqual([null, null]);
  });
});

describe('an absence is excluded from an average, never counted zero', () => {
  it('averages a student on the papers they sat', () => {
    const average = weightedAverage([
      { value: 12, coefficient: 3 },
      { value: null, coefficient: 2 },
      { value: 16, coefficient: 1 }
    ]);

    expect(average).toBeCloseTo((12 * 3 + 16 * 1) / 4);
  });

  it('is not the same as scoring zero on the missed paper', () => {
    const excluded = weightedAverage([
      { value: 12, coefficient: 1 },
      { value: null, coefficient: 1 }
    ]);
    const asZero = weightedAverage([
      { value: 12, coefficient: 1 },
      { value: 0, coefficient: 1 }
    ]);

    expect(excluded).toBeCloseTo(12);
    expect(asZero).toBeCloseTo(6);
  });

  it('returns null when nothing was reported — no mark is not zero', () => {
    expect(weightedAverage([{ value: null, coefficient: 3 }])).toBeNull();
    expect(weightedAverage([])).toBeNull();
  });

  it('ignores a subject absent from the grid rather than weighting it zero', () => {
    const average = weightedAverage([
      { value: 8, coefficient: 4 },
      { value: 20, coefficient: 0 }
    ]);

    expect(average).toBeCloseTo(8);
  });
});

describe('the two targets go together, and validation says so', () => {
  const BASE = {
    kind: 'DS' as const,
    title: 'DS n°1',
    heldOn: '2026-09-20',
    coefficient: 3,
    pointsTotal: 107
  };

  it('accepts both absent — no harmonisation, only the rescaling', () => {
    expect(ZCreateAssessment.safeParse(BASE).success).toBe(true);
  });

  it('accepts both present and ordered', () => {
    expect(ZCreateAssessment.safeParse({ ...BASE, harmonizedMin: 5, harmonizedMax: 18 }).success).toBe(true);
  });

  it('refuses one alone, in either direction', () => {
    expect(ZCreateAssessment.safeParse({ ...BASE, harmonizedMin: 5 }).success).toBe(false);
    expect(ZCreateAssessment.safeParse({ ...BASE, harmonizedMax: 18 }).success).toBe(false);
  });

  it('refuses a low target above the high one', () => {
    expect(ZCreateAssessment.safeParse({ ...BASE, harmonizedMin: 18, harmonizedMax: 5 }).success).toBe(false);
  });

  it('takes the targets on an update too — they are set after the marks are in', () => {
    expect(ZUpdateAssessment.safeParse({ harmonizedMin: 5, harmonizedMax: 18 }).success).toBe(true);
  });

  it('defaults the total to 20, so an unstated paper behaves as before', () => {
    const parsed = ZCreateAssessment.safeParse({ kind: 'DS', title: 'DS', heldOn: '2026-09-20', coefficient: 1 });

    expect(parsed.success && parsed.data.pointsTotal).toBe(20);
  });
});

describe('a reported mark is no longer capped at 20 by the schema', () => {
  it('accepts a raw mark above 20 — the paper may be out of 107', () => {
    const parsed = ZReportResults.safeParse({
      results: [{ profileId: '11111111-1111-4111-8111-111111111111', value: 96 }]
    });

    expect(parsed.success).toBe(true);
  });

  it('still refuses a negative mark', () => {
    const parsed = ZReportResults.safeParse({
      results: [{ profileId: '11111111-1111-4111-8111-111111111111', value: -1 }]
    });

    expect(parsed.success).toBe(false);
  });

  it('still accepts a blank — an absence is not a zero', () => {
    const parsed = ZReportResults.safeParse({
      results: [{ profileId: '11111111-1111-4111-8111-111111111111', value: null }]
    });

    expect(parsed.success).toBe(true);
  });
});
