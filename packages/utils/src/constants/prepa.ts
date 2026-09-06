/**
 * The French *classe préparatoire* taxonomy, as practised in Morocco.
 *
 * Two words that are not interchangeable, and the whole file exists to keep
 * them apart:
 *
 *   - a **filière** is a two-year cursus — MP, MPI, PC, PSI, TSI;
 *   - a **niveau** is one year of one — MPSI is the *first year of MP*, never a
 *     cursus of its own.
 *
 * A class carries a `niveau`. The filière is derived from it when it can be —
 * and for PCSI it cannot, which is the point of the whole design.
 *
 * See prd/scolarite/classes-seances-assiduite.md § Le corollaire.
 */

export const PREPA_NIVEAUX = [
  'MPSI',
  'MP2I',
  'PCSI',
  'PTSI',
  'TSI1',
  'BCPST1',
  'MP',
  'MPI',
  'PC',
  'PSI',
  'PT',
  'TSI2',
  'BCPST2',
  'ECG1',
  'ECG2',
  'ECT1',
  'ECT2'
] as const;
export type PrepaNiveau = (typeof PREPA_NIVEAUX)[number];

/** First-year niveaux, kept apart because a promotion moves a class between the two halves. */
export const PREPA_FIRST_YEAR_NIVEAUX = ['MPSI', 'MP2I', 'PCSI', 'PTSI', 'TSI1', 'BCPST1', 'ECG1', 'ECT1'] as const;

export function isPrepaNiveau(value: string | null | undefined): value is PrepaNiveau {
  return value !== null && value !== undefined && (PREPA_NIVEAUX as readonly string[]).includes(value);
}

/** True for the first year of a cursus. */
export function isFirstYearNiveau(niveau: string | null | undefined): boolean {
  return isPrepaNiveau(niveau) && (PREPA_FIRST_YEAR_NIVEAUX as readonly string[]).includes(niveau);
}

/**
 * La filière d'un niveau de **seconde année**, `null` pour une première année.
 *
 * Il n'y a plus de table : le nom du niveau de seconde année *est* celui de la
 * filière, au chiffre près — `MP` pour MP, `TSI2` pour TSI, `ECG2` pour ECG. La
 * table qui faisait correspondre les deux n'ajoutait donc rien, et elle
 * demandait de trancher une question qui n'a pas de réponse unique : MPSI
 * conduit-il à PSI ? En France oui, au Maroc non — et une constante ne peut pas
 * être vraie des deux côtés.
 *
 * **Une première année n'a pas de filière, et c'est la bonne réponse.** Ce
 * n'était déjà qu'à demi dit par les deux valeurs que rendait PCSI ; le `null`
 * le dit franchement. Qui a besoin d'une filière doit attendre la seconde
 * année, où l'élève l'a effectivement choisie.
 */
export function getFiliereOfNiveau(niveau: string | null | undefined): string | null {
  if (!isPrepaNiveau(niveau)) return null;
  if ((PREPA_FIRST_YEAR_NIVEAUX as readonly string[]).includes(niveau)) return null;

  // Le chiffre final distingue l'année de la filière — `TSI2` de `TSI` — là où
  // MP, MPI, PC, PSI et PT portent déjà le nom nu.
  return niveau.replace(/\d$/, '');
}
