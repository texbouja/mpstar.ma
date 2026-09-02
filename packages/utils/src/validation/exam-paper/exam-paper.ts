import * as z from 'zod';

/**
 * Exam papers ("sujets de concours") are the public library: past competitive-exam
 * papers with their solutions, browsable without an account.
 *
 * They are deliberately **not** courses. A paper belongs to no class and has no
 * enrolment — it is catalogued by a fixed five-axis taxonomy and read by anyone.
 */

/**
 * The CPGE **niveau** a paper targets — one year of one track, not the track.
 *
 * `MPSI` is the first year of the MP filière, `PCSI` the first year shared by PC
 * and PSI. Four second-year niveaux (`MP`, `MPI`, `PC`, `PSI`) are spelled exactly
 * like their filière, which is why a niveau can never be derived from a filière
 * name, nor the reverse. See prd/scolarite/classes-seances-assiduite.md
 * § Le corollaire for the full taxonomy.
 *
 * The persisted column is still `exam_paper.filiere`: renaming it means a
 * migration and a change to the public `?filiere=` facet of the papers library,
 * which is a separate job. Only the code-level name is corrected here.
 *
 * Closed in practice, but stored as text so a new one needs no migration.
 */
export const EXAM_PAPER_NIVEAUX = [
  'MPSI',
  'PCSI',
  'PTSI',
  'MP',
  'MPI',
  'PC',
  'PSI',
  'PT',
  'TSI',
  'ECG',
  'BCPST'
] as const;
export const ZExamPaperNiveau = z.enum(EXAM_PAPER_NIVEAUX);
export type TExamPaperNiveau = z.infer<typeof ZExamPaperNiveau>;

export const EXAM_PAPER_MATIERES = [
  'mathematiques',
  'physique',
  'chimie',
  'informatique',
  'sciences-industrielles',
  'francais',
  'philosophie',
  'anglais',
  'economie'
] as const;
export const ZExamPaperMatiere = z.enum(EXAM_PAPER_MATIERES);
export type TExamPaperMatiere = z.infer<typeof ZExamPaperMatiere>;

/**
 * A paper carries an "énoncé" and, usually later, a "corrigé". They are separate
 * resources rather than two columns so each can be published — and one day gated —
 * on its own schedule.
 */
export const EXAM_PAPER_RESOURCE_KINDS = ['enonce', 'corrige'] as const;
export const ZExamPaperResourceKind = z.enum(EXAM_PAPER_RESOURCE_KINDS);
export type TExamPaperResourceKind = z.infer<typeof ZExamPaperResourceKind>;

/** `html` is rendered at ingest from an azprose markdown bundle; `pdf` is served as-is. */
export const EXAM_PAPER_RESOURCE_FORMATS = ['html', 'pdf'] as const;
export const ZExamPaperResourceFormat = z.enum(EXAM_PAPER_RESOURCE_FORMATS);
export type TExamPaperResourceFormat = z.infer<typeof ZExamPaperResourceFormat>;

/**
 * Everything is `public` today. `authenticated` exists so putting corrigés behind
 * a login later is a value change on one row, not a schema migration.
 */
export const EXAM_PAPER_VISIBILITIES = ['public', 'authenticated'] as const;
export const ZExamPaperVisibility = z.enum(EXAM_PAPER_VISIBILITIES);
export type TExamPaperVisibility = z.infer<typeof ZExamPaperVisibility>;

const currentYear = new Date().getFullYear();

/** Oldest French competitive-exam papers worth cataloguing; guards against typos like 19 or 202. */
const EARLIEST_EXAM_YEAR = 1970;

export const ZExamPaperTaxonomy = z.object({
  matiere: ZExamPaperMatiere,
  filiere: ZExamPaperNiveau,
  concours: z.string().min(1).max(80),
  /** A session can be published slightly ahead of the calendar year, hence the +1. */
  annee: z
    .number()
    .int()
    .min(EARLIEST_EXAM_YEAR)
    .max(currentYear + 1),
  epreuve: z.string().min(1).max(120)
});
export type TExamPaperTaxonomy = z.infer<typeof ZExamPaperTaxonomy>;

export const ZExamPaperCreate = ZExamPaperTaxonomy.extend({
  title: z.string().min(1).max(200),
  description: z.string().max(2000).optional(),
  /** Omitted on create: the service derives it from the taxonomy and guarantees uniqueness. */
  slug: z
    .string()
    .min(1)
    .max(200)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Slug must be lowercase alphanumeric segments separated by hyphens')
    .optional(),
  isPublished: z.boolean().default(false)
});
export type TExamPaperCreate = z.infer<typeof ZExamPaperCreate>;

export const ZExamPaperUpdate = ZExamPaperCreate.partial().refine((value) => Object.keys(value).length > 0, {
  message: 'At least one field is required'
});
export type TExamPaperUpdate = z.infer<typeof ZExamPaperUpdate>;

export const ZExamPaperParam = z.object({
  examPaperId: z.uuid()
});
export type TExamPaperParam = z.infer<typeof ZExamPaperParam>;

export const ZExamPaperSlugParam = z.object({
  slug: z.string().min(1).max(200)
});
export type TExamPaperSlugParam = z.infer<typeof ZExamPaperSlugParam>;

export const EXAM_PAPER_SORTS = ['recent', 'oldest', 'title'] as const;
export const ZExamPaperSort = z.enum(EXAM_PAPER_SORTS);
export type TExamPaperSort = z.infer<typeof ZExamPaperSort>;

/**
 * Inventory query. The catalogue is expected to reach several hundred papers, so
 * the list is always paginated and never returned whole.
 */
export const ZExamPaperListQuery = z.object({
  matiere: ZExamPaperMatiere.optional(),
  filiere: ZExamPaperNiveau.optional(),
  concours: z.string().min(1).max(80).optional(),
  annee: z.coerce
    .number()
    .int()
    .min(EARLIEST_EXAM_YEAR)
    .max(currentYear + 1)
    .optional(),
  /** Free-text search over title and description. */
  q: z.string().min(1).max(120).optional(),
  sort: ZExamPaperSort.default('recent'),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(24)
});
export type TExamPaperListQuery = z.infer<typeof ZExamPaperListQuery>;

/**
 * Resource payload. `html` carries rendered markup plus the markdown it came from —
 * keeping the source is what makes a later re-render (new math engine, new theme)
 * possible without asking authors to re-export.
 */
/**
 * How a resource's mathematics was composed. Mirrors the import bundle's `math`
 * block, stored per resource so an énoncé and a corrigé exported from different
 * documents keep their own preamble.
 */
export const ZExamPaperResourceMath = z.object({
  packages: z.array(z.string().min(1).max(40)).max(20).default([]),
  preamble: z.string().max(20000).default('')
});
export type TExamPaperResourceMath = z.infer<typeof ZExamPaperResourceMath>;

export const ZExamPaperResourceUpsert = z
  .object({
    kind: ZExamPaperResourceKind,
    format: ZExamPaperResourceFormat,
    visibility: ZExamPaperVisibility.default('public'),
    isPublished: z.boolean().default(false),
    /** `html` only: markup rendered at ingest, already sanitized. */
    contentHtml: z.string().optional(),
    /** `html` only: the markdown the HTML was rendered from. */
    sourceMarkdown: z.string().optional(),
    /**
     * `html` only: the MathJax preamble and packages the markdown was composed
     * with. Kept because a re-render without them leaves every custom macro
     * undefined — the source alone is not enough to reproduce the output.
     */
    math: ZExamPaperResourceMath.optional(),
    /** `html` only: expressions MathJax could not typeset at ingest. */
    mathErrors: z.array(z.string()).optional(),
    /** `pdf` only: object-storage key of the uploaded file. */
    fileKey: z.string().min(1).max(500).optional(),
    fileSizeBytes: z.number().int().positive().optional()
  })
  .superRefine((value, ctx) => {
    if (value.format === 'html' && !value.contentHtml) {
      ctx.addIssue({
        code: 'custom',
        path: ['contentHtml'],
        message: 'contentHtml is required when format is html'
      });
    }

    if (value.format === 'pdf' && !value.fileKey) {
      ctx.addIssue({
        code: 'custom',
        path: ['fileKey'],
        message: 'fileKey is required when format is pdf'
      });
    }
  });
export type TExamPaperResourceUpsert = z.infer<typeof ZExamPaperResourceUpsert>;

/**
 * Editing one resource in place.
 *
 * Deliberately not `POST /import`: that route is idempotent on the slug it
 * derives from the taxonomy, so a paper whose slug was suffixed (`…-2`) or set
 * by hand would be *duplicated* rather than updated. Addressing the resource by
 * its paper id removes the ambiguity, and this is the only write path besides
 * import that runs the markdown through MathJax.
 */
export const ZExamPaperResourceMarkdown = z.object({
  markdown: z.string().min(1),
  math: ZExamPaperResourceMath.default({ packages: [], preamble: '' }),
  visibility: ZExamPaperVisibility.default('public'),
  isPublished: z.boolean().default(true)
});
export type TExamPaperResourceMarkdown = z.infer<typeof ZExamPaperResourceMarkdown>;

export const ZExamPaperResourceParam = z.object({
  examPaperId: z.uuid(),
  kind: ZExamPaperResourceKind
});
export type TExamPaperResourceParam = z.infer<typeof ZExamPaperResourceParam>;

/**
 * Builds the canonical slug from the taxonomy, e.g.
 * `mines-ponts-2024-mp-mathematiques-maths-1`. The service appends a numeric
 * suffix when a paper with the same slug already exists.
 */
export function buildExamPaperSlug(taxonomy: TExamPaperTaxonomy): string {
  const segments = [taxonomy.concours, String(taxonomy.annee), taxonomy.filiere, taxonomy.matiere, taxonomy.epreuve];

  return segments
    .join(' ')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 200);
}
