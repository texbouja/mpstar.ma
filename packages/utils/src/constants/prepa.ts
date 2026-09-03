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

/** The five scientific cursus. BCPST and PT exist elsewhere, not here. */
export const PREPA_FILIERES = ['MP', 'MPI', 'PC', 'PSI', 'TSI'] as const;
export type PrepaFiliere = (typeof PREPA_FILIERES)[number];

/**
 * The nine years a class can be in. Four second-year niveaux — MP, MPI, PC,
 * PSI — bear exactly the name of their filière: read alone, `MP` does not say
 * whether it means the cursus or its second year. That collision is why nothing
 * here derives one from the other by name.
 */
export const PREPA_NIVEAUX = ['MPSI', 'MPII', 'PCSI', 'TSI1', 'MP', 'MPI', 'PC', 'PSI', 'TSI2'] as const;
export type PrepaNiveau = (typeof PREPA_NIVEAUX)[number];

/** First-year niveaux, kept apart because a promotion moves a class between the two halves. */
export const PREPA_FIRST_YEAR_NIVEAUX = ['MPSI', 'MPII', 'PCSI', 'TSI1'] as const;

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
  TSI2: ['TSI']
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
