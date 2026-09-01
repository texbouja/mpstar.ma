import type { AssessmentLedger, AssessmentResultItem, ReportGridRow, StudentAverage } from './types';
import { MAX_ASSESSMENT_VALUE, MIN_ASSESSMENT_VALUE } from '@cio/utils/validation/assessment';

/**
 * Pure shaping helpers for the grading ledger. No API calls, no stores — every
 * input is passed in.
 */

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
 * Weighted mean of a student's marks across the organization's assessments, each
 * weighted by its coefficient. Absences (null `value`) are left out of both the
 * numerator and the denominator rather than counted as zero. Returns `null` when
 * the student has no numeric mark yet.
 */
export function studentAverages(ledger: AssessmentLedger): StudentAverage[] {
  const coefficientByAssessment = new Map(
    ledger.assessments.map((assessment) => [assessment.id, assessment.coefficient])
  );

  const byStudent = new Map<
    string,
    { name: string; weightedSum: number; weightTotal: number; reportedCount: number }
  >();

  for (const result of ledger.results) {
    const entry = byStudent.get(result.profileId) ?? {
      name: result.studentName,
      weightedSum: 0,
      weightTotal: 0,
      reportedCount: 0
    };

    if (result.value !== null) {
      const coefficient = coefficientByAssessment.get(result.assessmentId) ?? 1;
      entry.weightedSum += result.value * coefficient;
      entry.weightTotal += coefficient;
      entry.reportedCount += 1;
    }

    byStudent.set(result.profileId, entry);
  }

  return [...byStudent.entries()]
    .map(([profileId, entry]) => ({
      profileId,
      studentName: entry.name,
      weightedAverage: entry.weightTotal > 0 ? entry.weightedSum / entry.weightTotal : null,
      reportedCount: entry.reportedCount
    }))
    .sort((a, b) => a.studentName.localeCompare(b.studentName, 'fr'));
}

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

    return previous.valueText.trim() !== row.valueText.trim() || previous.comment.trim() !== row.comment.trim();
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
 * Reads the grid into a batch payload. A blank mark is an absence (`null`); a
 * mark outside 0–20 is collected in `invalidRows` so the caller can refuse the
 * save and point at the offending students.
 */
export function toReportPayload(rows: ReportGridRow[]): ReportGridValidation {
  const results: ReportGridValidation['results'] = [];
  const invalidRows: string[] = [];

  for (const row of rows) {
    const trimmed = row.valueText.trim();
    let value: number | null = null;

    if (trimmed !== '') {
      const parsed = Number(trimmed.replace(',', '.'));

      if (!Number.isFinite(parsed) || parsed < MIN_ASSESSMENT_VALUE || parsed > MAX_ASSESSMENT_VALUE) {
        invalidRows.push(row.studentName);
        continue;
      }

      value = parsed;
    }

    results.push({ profileId: row.profileId, value, comment: row.comment.trim() || null });
  }

  return { results, invalidRows };
}
