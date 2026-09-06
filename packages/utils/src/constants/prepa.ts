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
export const PREPA_FILIERES = ['MP', 'MPI', 'PC', 'PSI', 'PT', 'TSI', 'BCPST', 'ECG', 'ECT'] as const;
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

/**
 * Vers quelle(s) filière(s) un niveau conduit.
 *
 * **Plusieurs valeurs ne sont pas une lacune à combler.** Une classe de PCSI n'a
 * pas de filière : l'embranchement vers PC ou PSI se joue en seconde année.
 * Forcer une valeur inventerait une information ; qui a besoin d'une filière
 * unique doit lire « deux » comme « indéterminé », jamais prendre la première.
 * PTSI et MP2I sont dans le même cas.
 *
 * **Ce que cette table dit, et ce qu'elle ne dit pas.** Elle décrit la structure
 * générale des prépas, pas ce que ce centre-ci ouvre : au Maroc, PC, PT et
 * BCPST n'existent pas, si bien que PSI ne s'atteint en pratique que par PCSI.
 * Ce filtre-là appartient aux classes réellement créées, pas à la taxonomie —
 * une école qui n'ouvre pas une filière ne la fait pas disparaître du paysage.
 *
 * Une table plutôt qu'une ligne de base : l'ensemble est clos, minuscule, et
 * stable depuis des décennies.
 */
const NIVEAU_FILIERES: Record<PrepaNiveau, readonly PrepaFiliere[]> = {
  MPSI: ['MP'],
  // MP2I ouvre les deux : MP et MPI. Le nom est bien **MP2I** — mathématiques,
  // physique, ingénierie et informatique — et non « MPII », faute d'écriture
  // corrigée le 6 septembre 2026 avant qu'aucune classe ne la porte.
  MP2I: ['MP', 'MPI'],
  PCSI: ['PC', 'PSI'],
  PTSI: ['PT', 'PSI'],
  TSI1: ['TSI'],
  // **BCPST est linéaire** : deux années d'une même voie, sans embranchement.
  // La première année n'y détermine donc rien, elle continue.
  BCPST1: ['BCPST'],
  MP: ['MP'],
  MPI: ['MPI'],
  PC: ['PC'],
  PSI: ['PSI'],
  PT: ['PT'],
  TSI2: ['TSI'],
  BCPST2: ['BCPST'],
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
