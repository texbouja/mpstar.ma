/**
 * Subjects are stored as slugs so a new one costs no migration; the label a
 * teacher reads is a translation, resolved at render time.
 */
export function matiereLabelKey(matiere: string): string {
  return `exam_papers.matieres.${matiere}`;
}

export function resourceKindLabelKey(kind: string): string {
  return `exam_papers.resource_kinds.${kind}`;
}

/**
 * Filières are acronyms (MPSI, PC, BCPST…) that read the same in every language,
 * so they are shown as stored rather than translated.
 */
export function taxonomySummary(paper: {
  matiere: string;
  filiere: string;
  concours: string;
  annee: number;
  epreuve: string;
}): string {
  return [paper.filiere, paper.concours, String(paper.annee), paper.epreuve].join(' · ');
}

export const EMPTY_TAXONOMY_FILTER = 'all';

/** Select cannot hold `undefined`, so "no filter" travels as a sentinel value. */
export function fromFilterValue(value: string): string | undefined {
  return value === EMPTY_TAXONOMY_FILTER ? undefined : value;
}

export function toFilterValue(value: string | undefined): string {
  return value ?? EMPTY_TAXONOMY_FILTER;
}
