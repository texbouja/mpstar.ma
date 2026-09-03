import type { AcademicTermDraft, AcademicTermItem } from './types';

/**
 * Pure helpers for the terms screen. Dates are `YYYY-MM-DD` throughout, so
 * string comparison is chronological comparison and no Date is constructed —
 * which also keeps the whole file free of time-zone questions.
 */

/** Two inclusive intervals overlap when each starts no later than the other ends. */
export function termsOverlap(first: AcademicTermDraft, second: AcademicTermItem): boolean {
  return first.startsOn <= second.endsOn && second.startsOn <= first.endsOn;
}

/**
 * The existing terms a draft would collide with, so the screen can name them
 * before the request leaves. The server refuses the same case; this is the half
 * that lets the message say *which* period is in the way.
 */
export function findTermConflicts(
  draft: AcademicTermDraft,
  terms: AcademicTermItem[],
  excludeTermId?: string
): AcademicTermItem[] {
  return terms.filter((term) => term.id !== excludeTermId && termsOverlap(draft, term));
}

/** A term is well-formed when it carries a name and does not end before it starts. */
export function isTermDraftComplete(draft: AcademicTermDraft): boolean {
  return draft.name.trim().length > 0 && draft.startsOn !== '' && draft.endsOn !== '' && draft.startsOn <= draft.endsOn;
}
