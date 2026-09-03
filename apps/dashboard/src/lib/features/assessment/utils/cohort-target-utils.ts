import { getFilieresForNiveau, isPrepaNiveau } from '@cio/utils/constants';

/** One class the assessment form can aim at. */
export interface TargetableCohort {
  id: string;
  name: string;
  niveau: string | null;
}

/** A "every MPSI" shortcut: a niveau and the classes it currently covers. */
export interface NiveauShortcut {
  niveau: string;
  cohortIds: string[];
}

/**
 * The niveau shortcuts a selection can offer, built from the classes that exist
 * right now.
 *
 * **The shortcut is resolved at the moment of choosing, never stored.** Picking
 * "every MPSI" selects the MPSI classes of today; a class created next week is
 * not retroactively targeted, and a class that changes niveau does not silently
 * leave a paper it sat. What gets saved is always a list of classes.
 */
export function buildNiveauShortcuts(cohorts: TargetableCohort[]): NiveauShortcut[] {
  const byNiveau = new Map<string, string[]>();

  for (const cohort of cohorts) {
    if (!isPrepaNiveau(cohort.niveau)) continue;

    const existing = byNiveau.get(cohort.niveau) ?? [];
    existing.push(cohort.id);
    byNiveau.set(cohort.niveau, existing);
  }

  return [...byNiveau.entries()]
    .map(([niveau, cohortIds]) => ({ niveau, cohortIds }))
    .sort((first, second) => first.niveau.localeCompare(second.niveau));
}

/** Classes bearing a niveau. A cohort without one is a plain grouping, not a class. */
export function onlyClasses(cohorts: TargetableCohort[]): TargetableCohort[] {
  return cohorts.filter((cohort) => isPrepaNiveau(cohort.niveau));
}

/**
 * The label under a class: its niveau, plus the cursus when there is exactly
 * one. A PCSI class shows its two, because it belongs to neither yet.
 */
export function cohortNiveauLabel(niveau: string | null): string {
  if (!isPrepaNiveau(niveau)) return '';

  const filieres = getFilieresForNiveau(niveau);
  if (filieres.length === 1) return `${niveau} · ${filieres[0]}`;

  return `${niveau} · ${filieres.join(' / ')}`;
}
