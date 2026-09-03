/**
 * Harmonisation — bringing a paper's raw marks onto the 20-point scale the
 * bulletin reads.
 *
 * Nothing here is ever persisted. A harmonised mark, an average and a rank are
 * all recomputed on every read (invariant 9): adding points to one copy after a
 * réclamation must move the whole class, and a stored number would not.
 *
 * See prd/scolarite/classes-seances-assiduite.md § 4.7.
 */

/** The 20-point scale every reading is expressed on — the French convention. */
export const HARMONIZED_SCALE = 20;

/** What a paper needs to state before its marks can be read. */
export interface HarmonizationParams {
  /** The paper's real total: 107, 63, 20… */
  pointsTotal: number;
  /** The lowest mark on 20 the class should end up with, or null for no harmonisation. */
  harmonizedMin: number | null;
  /** The highest mark on 20, or null. Both targets go together. */
  harmonizedMax: number | null;
}

/** True when both targets are set — the only shape that harmonises rather than rescales. */
export function hasHarmonizationTargets(params: HarmonizationParams): boolean {
  return params.harmonizedMin !== null && params.harmonizedMax !== null;
}

/**
 * The observed extremes of a set of raw marks, absences excluded.
 *
 * **An absence is not the lowest mark.** A null means the paper was never handed
 * in; counting it as a zero would drag the whole affine transform down and give
 * every present student a mark they did not earn.
 *
 * Returns null when nothing was reported at all.
 */
export function rawMarkRange(rawValues: readonly (number | null)[]): { min: number; max: number } | null {
  const reported = rawValues.filter((value): value is number => value !== null);
  if (reported.length === 0) return null;

  return { min: Math.min(...reported), max: Math.max(...reported) };
}

/**
 * Brings one raw mark onto 20.
 *
 * Three cases, and the third is the one that bites:
 *
 * - **targets set** — affine on the observed extremes, so the lowest copy lands
 *   on `harmonizedMin` and the highest on `harmonizedMax`;
 * - **no targets** — plain rescaling, `raw × 20 / pointsTotal`;
 * - **every copy on the same raw mark**, or a single copy handed in — the affine
 *   is undefined (its denominator is zero). Falls back to the rescaling rather
 *   than dividing by zero and slipping a NaN into an average.
 */
export function harmonizeMark(
  rawValue: number | null,
  params: HarmonizationParams,
  range: { min: number; max: number } | null
): number | null {
  if (rawValue === null) return null;

  const scaled = params.pointsTotal > 0 ? (rawValue * HARMONIZED_SCALE) / params.pointsTotal : 0;

  if (!hasHarmonizationTargets(params) || range === null) return scaled;

  const spread = range.max - range.min;
  if (spread === 0) return scaled;

  const targetMin = params.harmonizedMin!;
  const targetMax = params.harmonizedMax!;

  return targetMin + ((rawValue - range.min) * (targetMax - targetMin)) / spread;
}

/**
 * Harmonises a whole paper at once, so the extremes are computed from the same
 * set the marks are drawn from. Absences stay null throughout.
 */
export function harmonizeMarks(rawValues: readonly (number | null)[], params: HarmonizationParams): (number | null)[] {
  const range = rawMarkRange(rawValues);

  return rawValues.map((rawValue) => harmonizeMark(rawValue, params, range));
}

/**
 * Dense ranks over harmonised marks, best first: the two students on 15 share
 * rank 1, and the next one is 2.
 *
 * Dense rather than competition ranking ("1, 1, 3") because a prépa reads a rank
 * as a position in the class, and a skipped number reads as a missing student.
 * Absences get no rank at all — null, never last.
 */
export function rankMarks(values: readonly (number | null)[]): (number | null)[] {
  const reported = values.filter((value): value is number => value !== null);
  const distinctDescending = [...new Set(reported)].sort((first, second) => second - first);
  const rankByValue = new Map(distinctDescending.map((value, index) => [value, index + 1]));

  return values.map((value) => (value === null ? null : (rankByValue.get(value) ?? null)));
}

/**
 * The mean of the marks that exist, weighted by their coefficients.
 *
 * **An absence is excluded from the numerator and the denominator alike** — it
 * is never counted as a zero. A student who sat one paper out of three is
 * averaged on the two they sat; treating the third as zero would report a
 * failure nobody observed.
 *
 * Returns null when nothing was reported: no mark is not the same as zero.
 */
export function weightedAverage(entries: readonly { value: number | null; coefficient: number }[]): number | null {
  let weightedSum = 0;
  let weightSum = 0;

  for (const entry of entries) {
    if (entry.value === null) continue;
    if (entry.coefficient <= 0) continue;

    weightedSum += entry.value * entry.coefficient;
    weightSum += entry.coefficient;
  }

  if (weightSum === 0) return null;

  return weightedSum / weightSum;
}
