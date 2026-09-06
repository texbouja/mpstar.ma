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

/**
 * Les cursus, scientifiques et commerciaux. BCPST et PT existent ailleurs, pas ici.
 *
 * **ECG et non ECS** : la voie s'appelait « économique et commerciale, option
 * scientifique » et a été renommée **ECG** — économique et commerciale, voie
 * générale — lors de la réforme. Le nom d'hier survit dans les listes de
 * service, il ne doit pas survivre dans les tables. **ECT** est la voie
 * technologique, distincte et non une option de la précédente.
 */
export const PREPA_FILIERES = ['MP', 'MPI', 'PC', 'PSI', 'TSI', 'ECG', 'ECT'] as const;
export type PrepaFiliere = (typeof PREPA_FILIERES)[number];

/**
 * Les treize années où une classe peut se trouver.
 *
 * Quatre niveaux de seconde année — MP, MPI, PC, PSI — portent exactement le nom
 * de leur filière : lu seul, `MP` ne dit pas s'il désigne le cursus ou sa
 * seconde année. C'est cette collision qui interdit d'en déduire l'un de
 * l'autre par le nom.
 *
 * Les quatre derniers viennent des voies commerciales, oubliées à la rédaction
 * initiale — le centre en compte deux classes, et leurs professeurs étaient
 * restés sans classe faute de niveau où les mettre.
 */
export const PREPA_NIVEAUX = [
  'MPSI',
  'MPII',
  'PCSI',
  'TSI1',
  'MP',
  'MPI',
  'PC',
  'PSI',
  'TSI2',
  'ECG1',
  'ECG2',
  'ECT1',
  'ECT2'
] as const;
export type PrepaNiveau = (typeof PREPA_NIVEAUX)[number];

/** First-year niveaux, kept apart because a promotion moves a class between the two halves. */
export const PREPA_FIRST_YEAR_NIVEAUX = ['MPSI', 'MPII', 'PCSI', 'TSI1', 'ECG1', 'ECT1'] as const;

/**
 * Which filière(s) a niveau belongs to.
 *
 * **PCSI returns two, and that is not a gap to fill.** A PCSI class has no
 * filière: the split into PC or PSI happens in the second year only. Forcing
 * one would invent information, so callers that need a single filière must
 * treat two as "undetermined" rather than picking the first.
 *
 * A table rather than a database row: the set is closed, tiny, and has been
 * stable for decades.
 */
const NIVEAU_FILIERES: Record<PrepaNiveau, readonly PrepaFiliere[]> = {
  MPSI: ['MP'],
  MPII: ['MPI'],
  PCSI: ['PC', 'PSI'],
  TSI1: ['TSI'],
  MP: ['MP'],
  MPI: ['MPI'],
  PC: ['PC'],
  PSI: ['PSI'],
  TSI2: ['TSI'],
  // Les voies commerciales ne connaissent pas l'indétermination de PCSI : la
  // filière est fixée dès la première année.
  ECG1: ['ECG'],
  ECG2: ['ECG'],
  ECT1: ['ECT'],
  ECT2: ['ECT']
};

export function isPrepaNiveau(value: string | null | undefined): value is PrepaNiveau {
  return value !== null && value !== undefined && (PREPA_NIVEAUX as readonly string[]).includes(value);
}

/** Every filière this niveau can lead to. Empty for an unknown value, two for PCSI. */
export function getFilieresForNiveau(niveau: string | null | undefined): readonly PrepaFiliere[] {
  if (!isPrepaNiveau(niveau)) return [];

  return NIVEAU_FILIERES[niveau];
}

/**
 * The filière of a niveau when there is exactly one, `null` otherwise.
 *
 * `null` covers two different truths — an unknown niveau, and a PCSI class whose
 * filière genuinely does not exist yet. Screens show it as a normal
 * indetermination, never as a field left to fill.
 */
export function getFiliereForNiveau(niveau: string | null | undefined): PrepaFiliere | null {
  const filieres = getFilieresForNiveau(niveau);

  return filieres.length === 1 ? filieres[0]! : null;
}

/** True for the first year of a cursus. */
export function isFirstYearNiveau(niveau: string | null | undefined): boolean {
  return isPrepaNiveau(niveau) && (PREPA_FIRST_YEAR_NIVEAUX as readonly string[]).includes(niveau);
}
