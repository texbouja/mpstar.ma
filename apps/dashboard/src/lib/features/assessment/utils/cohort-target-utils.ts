import { getFiliereOfNiveau, isPrepaNiveau } from '@cio/utils/constants';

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
 * Le libellé sous une classe : son niveau, et la filière quand la seconde année
 * la nomme.
 *
 * Une première année n'en affiche aucune, et ce n'est pas un champ vide : elle
 * n'a pas encore de filière. L'écrire « MPSI · MP » laisserait croire que le
 * choix est fait.
 */
export function cohortNiveauLabel(niveau: string | null): string {
  if (!isPrepaNiveau(niveau)) return '';

  const filiere = getFiliereOfNiveau(niveau);

  return filiere && filiere !== niveau ? `${niveau} · ${filiere}` : niveau;
}
