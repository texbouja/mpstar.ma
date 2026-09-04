import type { AssessmentResultItem, NumericFieldValue, ReportGridRow } from './types';
import { MIN_ASSESSMENT_VALUE } from '@cio/utils/validation/assessment';

/**
 * Pure shaping helpers for the grading ledger. No API calls, no stores — every
 * input is passed in.
 */

/**
 * The text of a field bound to a numeric input.
 *
 * `<input type="number">` hands back a number, or `null` when emptied — never
 * the `''` the field was seeded with. Calling `.trim()` on one such field is
 * what broke the assessment modal: the derived threw at the first keystroke,
 * the component stopped reacting, and Save silently did nothing. Every read of
 * a `NumericFieldValue` goes through here.
 */
export function numericFieldText(value: NumericFieldValue | undefined): string {
  if (value === null || value === undefined) return '';

  return String(value).trim();
}

/** Translation key for an assessment kind (`DS` | `COLLE`). */
export function assessmentKindLabelKey(kind: string): string {
  return `scolarite.kind.${kind.toLowerCase()}`;
}

/** A mark over 20, French style, or a dash for an absence / unreported paper. */
export function formatMark(value: number | null | undefined): string {
  if (value === null || value === undefined) return '—';

  return value.toLocaleString('fr-FR', { minimumFractionDigits: 0, maximumFractionDigits: 2 });
}

/**
 * **Removed on purpose, and it is not a regression.**
 *
 * `studentAverages` computed one weighted mean over *every* assessment of the
 * organization, subjects mixed. That was defensible while a paper had no
 * subject; the moment `subject_id` exists it averages maths with philosophy,
 * and the number it produces has never meant anything in a prépa.
 *
 * The averages page now reads `GET /assessment/bulletin`, which answers three
 * separate readings — per paper, per subject, and general through a named grid.
 * Do not reinstate a single all-subjects mean.
 */

/** Turns the reported results into editable grid lines, sorted by student name. */
export function toReportGridRows(results: AssessmentResultItem[]): ReportGridRow[] {
  return results
    .map((result) => ({
      profileId: result.profileId,
      studentName: result.studentName,
      valueText: result.value === null ? '' : String(result.value),
      comment: result.comment ?? ''
    }))
    .sort((a, b) => a.studentName.localeCompare(b.studentName, 'fr'));
}

/**
 * The lines of the grid that belong to one class.
 *
 * Hiding, never dropping: the caller keeps the whole grid in hand, so a mark
 * typed under MPSI 1 is still saved after switching the filter to MPSI 2. The
 * filter is a way of reading a pile of copies, and changes neither the paper nor
 * its harmonisation.
 *
 * A line whose student sits in **no** targeted class — someone added by hand, or
 * a mark reported before the classes were named — belongs to no filter and shows
 * only when none is applied. Dropping him from every view would hide a mark
 * nobody could then find.
 */
export function rowsInCohort(
  rows: ReportGridRow[],
  cohortIdsByProfile: Map<string, string[]>,
  cohortId: string | null
): ReportGridRow[] {
  if (!cohortId) return rows;

  return rows.filter((row) => (cohortIdsByProfile.get(row.profileId) ?? []).includes(cohortId));
}

/**
 * The lines whose mark or comment differs from what was last loaded or saved; a
 * line absent from `saved` is new, therefore dirty.
 *
 * Only these are sent. Replaying an untouched line would re-stamp it with the
 * current user and the current time — in a grading ledger, who reported a mark
 * and when is part of the record. The query refuses that re-stamp too, but the
 * grid has no business asking for it.
 */
export function dirtyReportRows(rows: ReportGridRow[], saved: ReportGridRow[]): ReportGridRow[] {
  const savedByProfile = new Map(saved.map((row) => [row.profileId, row]));

  return rows.filter((row) => {
    const previous = savedByProfile.get(row.profileId);
    if (!previous) return true;

    return (
      numericFieldText(previous.valueText) !== numericFieldText(row.valueText) ||
      previous.comment.trim() !== row.comment.trim()
    );
  });
}

/**
 * Why a roster entry cannot be graded yet. `assessment_result.profile_id` is a
 * non-null FK to `profile`, so someone invited but not yet joined has no row to
 * point at — the picker says so rather than dropping them silently.
 */
export function rosterUnavailableLabelKey(status: string): string {
  if (status === 'expired') return 'scolarite.report.roster_status.expired';
  if (status === 'revoked') return 'scolarite.report.roster_status.revoked';

  return 'scolarite.report.roster_status.pending';
}

export interface ReportGridValidation {
  results: { profileId: string; value: number | null; comment: string | null }[];
  invalidRows: string[];
}

/**
 * Reads the grid into a batch payload.
 *
 * A blank mark is an absence (`null`), never a zero. The upper bound is the
 * **paper's own total** — a DS marked out of 107 accepts 96 — so it is passed
 * in rather than read from `MAX_ASSESSMENT_VALUE`, which is now only the display
 * scale. Marks outside the range are collected in `invalidRows` so the caller
 * can refuse the save and name the students.
 */
export function toReportPayload(rows: ReportGridRow[], pointsTotal: number): ReportGridValidation {
  const results: ReportGridValidation['results'] = [];
  const invalidRows: string[] = [];

  for (const row of rows) {
    const trimmed = numericFieldText(row.valueText);
    let value: number | null = null;

    if (trimmed !== '') {
      const parsed = Number(trimmed.replace(',', '.'));

      if (!Number.isFinite(parsed) || parsed < MIN_ASSESSMENT_VALUE || parsed > pointsTotal) {
        invalidRows.push(row.studentName);
        continue;
      }

      value = parsed;
    }

    results.push({ profileId: row.profileId, value, comment: row.comment.trim() || null });
  }

  return { results, invalidRows };
}
