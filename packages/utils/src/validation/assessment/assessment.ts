import * as z from 'zod';

/**
 * The grading ledger ("registre de notation") — the real academic record.
 *
 * An `assessment` is a physical paper (a devoir surveillé or a colle) that
 * belongs to an organization, never to a course. An `assessment_result` is one
 * student's mark on one such paper. See prd/scolarite/README.md § Vocabulaire
 * for why none of `mark`, `grade`, `submission` or `epreuve` is reused here.
 */

/** Closed: a devoir surveillé or a colle. Backed by the ASSESSMENT_KIND pg enum. */
export const ASSESSMENT_KINDS = ['DS', 'COLLE'] as const;
export const ZAssessmentKind = z.enum(ASSESSMENT_KINDS);
export type TAssessmentKind = z.infer<typeof ZAssessmentKind>;

/**
 * Correction scheme: 1 = the tutor reports the marks, 2 = the papers are
 * digitised and barcode-matched. Only scheme 1 is implemented; scheme 2 is
 * stored so the ledger can record which procedure a paper follows.
 */
export const ZAssessmentScheme = z.union([z.literal(1), z.literal(2)]);
export type TAssessmentScheme = z.infer<typeof ZAssessmentScheme>;

/**
 * The scale every reading is expressed on — the French convention.
 *
 * **This is no longer the bound a reported mark is validated against.** A paper
 * carries its own `points_total` (107, 63…) and `ZReportResults` does not know
 * it, so the upper bound is checked in the service, which reads the paper. The
 * constant stays for what it still is: the display scale of a harmonised mark.
 * Do not reinstate it as a validation ceiling.
 */
export const MIN_ASSESSMENT_VALUE = 0;
export const MAX_ASSESSMENT_VALUE = 20;

/** Bounded below only; the upper bound belongs to the paper, and is checked in the service. */
const ZAssessmentValue = z.number().min(MIN_ASSESSMENT_VALUE);

/**
 * The harmonisation targets, on 20. Both null or both set — one alone is an
 * incoherent state, refused here rather than patched at computation time.
 */
const ZHarmonizationTargets = {
  pointsTotal: z.number().positive().max(1000),
  harmonizedMin: z.number().min(0).max(MAX_ASSESSMENT_VALUE).nullable(),
  harmonizedMax: z.number().min(0).max(MAX_ASSESSMENT_VALUE).nullable()
};

/** Both targets present and ordered, or both absent. Nothing in between. */
function targetsAreCoherent(value: { harmonizedMin?: number | null; harmonizedMax?: number | null }): boolean {
  const min = value.harmonizedMin ?? null;
  const max = value.harmonizedMax ?? null;

  if (min === null && max === null) return true;
  if (min === null || max === null) return false;

  return min < max;
}

const TARGETS_MESSAGE = 'The harmonisation targets go together, lowest below highest';

/**
 * The classes that sat a paper. An array, never a single id: in a centre every
 * class of one niveau sits the same DS, and a singular field would force
 * duplicating the paper per class or losing the information.
 *
 * Empty is allowed — a paper can be planned before its audience is settled.
 */
const ZAssessmentCohortIds = z.array(z.string().uuid()).max(100);

/** Nullable: assessments predate the subject table, and a null says "we do not know". */
const ZAssessmentSubjectId = z.string().uuid().nullable();

export const ZCreateAssessment = z
  .object({
    kind: ZAssessmentKind,
    title: z.string().min(1).max(200),
    heldOn: z.iso.date(),
    coefficient: z.number().positive().max(100),
    scheme: ZAssessmentScheme.default(1),
    isAnonymous: z.boolean().default(false),
    subjectId: ZAssessmentSubjectId.optional(),
    cohortIds: ZAssessmentCohortIds.optional(),
    pointsTotal: ZHarmonizationTargets.pointsTotal.default(MAX_ASSESSMENT_VALUE),
    harmonizedMin: ZHarmonizationTargets.harmonizedMin.optional(),
    harmonizedMax: ZHarmonizationTargets.harmonizedMax.optional()
  })
  .refine(targetsAreCoherent, { message: TARGETS_MESSAGE, path: ['harmonizedMax'] });
export type TCreateAssessment = z.infer<typeof ZCreateAssessment>;

/**
 * Every field optional, the harmonisation targets included.
 *
 * **The targets are edited after the marks are reported, not at creation.** One
 * cannot judge the class's showing before the copies are corrected: when the
 * paper is planned, the marker has nothing to pick 05 and 18 from. A form that
 * accepted them only at creation would make harmonisation unusable.
 */
export const ZUpdateAssessment = z
  .object({
    kind: ZAssessmentKind.optional(),
    title: z.string().min(1).max(200).optional(),
    heldOn: z.iso.date().optional(),
    coefficient: z.number().positive().max(100).optional(),
    scheme: ZAssessmentScheme.optional(),
    isAnonymous: z.boolean().optional(),
    subjectId: ZAssessmentSubjectId.optional(),
    /** Absent leaves the classes untouched; an empty array clears them. */
    cohortIds: ZAssessmentCohortIds.optional(),
    pointsTotal: ZHarmonizationTargets.pointsTotal.optional(),
    harmonizedMin: ZHarmonizationTargets.harmonizedMin.optional(),
    harmonizedMax: ZHarmonizationTargets.harmonizedMax.optional()
  })
  .refine(targetsAreCoherent, { message: TARGETS_MESSAGE, path: ['harmonizedMax'] });
export type TUpdateAssessment = z.infer<typeof ZUpdateAssessment>;

/**
 * Reporting marks is a batch operation: one row per student, saved together.
 * `value` accepts `null` for an absence or a paper never handed in.
 */
export const ZReportResults = z.object({
  results: z
    .array(
      z.object({
        profileId: z.string().uuid(),
        value: ZAssessmentValue.nullable(),
        comment: z.string().max(2000).nullable().optional()
      })
    )
    .min(1)
    .max(500)
});
export type TReportResults = z.infer<typeof ZReportResults>;

export const ZAssessmentParam = z.object({
  assessmentId: z.string().uuid()
});
export type TAssessmentParam = z.infer<typeof ZAssessmentParam>;

export const ZAssessmentMessageParam = z.object({
  assessmentId: z.string().uuid(),
  messageId: z.string().uuid()
});
export type TAssessmentMessageParam = z.infer<typeof ZAssessmentMessageParam>;

/**
 * A message on a paper — what a teacher writes when he sees an error and cannot
 * correct it himself.
 *
 * Plain text, trimmed, and nothing else: no title, no state, no recipient. The
 * gesture is « je signale », the scolarité reads it on the paper it concerns,
 * and the thread is the whole workflow (prd/scolarite § Lot 4ter).
 */
export const ZPostAssessmentMessage = z.object({
  content: z.string().trim().min(1).max(2000)
});
export type TPostAssessmentMessage = z.infer<typeof ZPostAssessmentMessage>;

/**
 * The academic term — the unit of time of the scolarité.
 *
 * A conseil de classe and a bulletin are held per term, so every reading of the
 * ledger is bounded by one: a subject average, a rank and a general ranking
 * always cover a period, never "everything so far" (invariant 12).
 *
 * The table is named neutrally and the screen says « Trimestre »: `term` alone
 * is too weak in a repo where the word already means a search term and a
 * duration, and `trimestre` would fix a count of three in the schema, which a
 * centre working in semesters has no reason to be refused.
 *
 * Nothing is attached to a term by a foreign key. An assessment belongs to the
 * term its `heldOn` falls into; membership is read from the dates, never
 * stored — a `term_id` column would go wrong the moment a date is corrected.
 */
export const ZCreateAcademicTerm = z
  .object({
    name: z.string().min(1).max(100),
    startsOn: z.iso.date(),
    endsOn: z.iso.date()
  })
  .refine((term) => term.startsOn <= term.endsOn, {
    message: 'A term must not end before it starts',
    path: ['endsOn']
  });
export type TCreateAcademicTerm = z.infer<typeof ZCreateAcademicTerm>;

/**
 * Both dates travel together even when only one changes: an ordering rule
 * cannot be checked against a value the payload does not carry, and a partial
 * update would push the check into the service where it does not belong.
 */
export const ZUpdateAcademicTerm = z
  .object({
    name: z.string().min(1).max(100).optional(),
    startsOn: z.iso.date(),
    endsOn: z.iso.date()
  })
  .refine((term) => term.startsOn <= term.endsOn, {
    message: 'A term must not end before it starts',
    path: ['endsOn']
  });
export type TUpdateAcademicTerm = z.infer<typeof ZUpdateAcademicTerm>;

export const ZAcademicTermParam = z.object({
  termId: z.string().uuid()
});
export type TAcademicTermParam = z.infer<typeof ZAcademicTermParam>;

/**
 * A subject taught by the organization — Mathématiques, Physique, Anglais.
 *
 * `shortName` is the timetable label: a grid cell fits « Maths », not
 * « Mathématiques ». It is a display concern the author writes once, not a
 * truncation the screens invent each time.
 *
 * **No coefficient here.** A devoir's weight lives on the assessment
 * (`assessment.coefficient`); a subject's weight lives in a named grid, because
 * there are several at once — one per concours, plus the ones the centre gives
 * itself. A column here would force electing one, and the first conseil de
 * classe would contradict it.
 */
export const ZCreateSubject = z.object({
  name: z.string().min(1).max(120),
  shortName: z.string().min(1).max(30)
});
export type TCreateSubject = z.infer<typeof ZCreateSubject>;

export const ZUpdateSubject = z.object({
  name: z.string().min(1).max(120).optional(),
  shortName: z.string().min(1).max(30).optional()
});
export type TUpdateSubject = z.infer<typeof ZUpdateSubject>;

/** Reordering sends the whole list: a position is only meaningful against its siblings. */
export const ZReorderSubjects = z.object({
  subjectIds: z.array(z.string().uuid()).min(1).max(200)
});
export type TReorderSubjects = z.infer<typeof ZReorderSubjects>;

export const ZSubjectParam = z.object({
  subjectId: z.string().uuid()
});
export type TSubjectParam = z.infer<typeof ZSubjectParam>;

/**
 * A named set of subject weights — « CNC — filière MP », « Bourses internes ».
 *
 * A grid is an aggregation parameter, not a world of its own: it is written
 * under `assessment:plan`, the same ADMIN + STAFF pair that plans a paper. No
 * new capability.
 */
export const ZCreateCoefficientGrid = z.object({
  name: z.string().min(1).max(150)
});
export type TCreateCoefficientGrid = z.infer<typeof ZCreateCoefficientGrid>;

export const ZUpdateCoefficientGrid = z.object({
  name: z.string().min(1).max(150)
});
export type TUpdateCoefficientGrid = z.infer<typeof ZUpdateCoefficientGrid>;

/**
 * The whole set of weights, saved at once.
 *
 * **A subject absent from the list is excluded from this grid**, not weighted
 * zero. The screen therefore sends only the rows the user filled, and clearing a
 * weight means dropping its entry — which is why this replaces rather than
 * merges.
 */
export const ZSetCoefficientGridEntries = z.object({
  entries: z
    .array(
      z.object({
        subjectId: z.string().uuid(),
        coefficient: z.number().positive().max(100)
      })
    )
    .max(200)
});
export type TSetCoefficientGridEntries = z.infer<typeof ZSetCoefficientGridEntries>;

export const ZCoefficientGridParam = z.object({
  gridId: z.string().uuid()
});
export type TCoefficientGridParam = z.infer<typeof ZCoefficientGridParam>;

/**
 * What the bulletin reading is bounded by.
 *
 * The term is not optional in spirit — invariant 12 forbids reading a bulletin
 * on "everything so far" — but it is optional in the schema, because an
 * organization that has cut no term yet must still see its marks rather than an
 * error. The screen opens on the current term and says so when there is none.
 */
export const ZBulletinQuery = z.object({
  termId: z.string().uuid().optional(),
  cohortId: z.string().uuid().optional(),
  gridId: z.string().uuid().optional()
});
export type TBulletinQuery = z.infer<typeof ZBulletinQuery>;
