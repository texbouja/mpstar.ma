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

/** Marks are out of 20, the French convention. A blank is an absence, not a zero. */
export const MIN_ASSESSMENT_VALUE = 0;
export const MAX_ASSESSMENT_VALUE = 20;

const ZAssessmentValue = z.number().min(MIN_ASSESSMENT_VALUE).max(MAX_ASSESSMENT_VALUE);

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

export const ZCreateAssessment = z.object({
  kind: ZAssessmentKind,
  title: z.string().min(1).max(200),
  heldOn: z.iso.date(),
  coefficient: z.number().positive().max(100),
  scheme: ZAssessmentScheme.default(1),
  isAnonymous: z.boolean().default(false),
  subjectId: ZAssessmentSubjectId.optional(),
  cohortIds: ZAssessmentCohortIds.optional()
});
export type TCreateAssessment = z.infer<typeof ZCreateAssessment>;

export const ZUpdateAssessment = z.object({
  kind: ZAssessmentKind.optional(),
  title: z.string().min(1).max(200).optional(),
  heldOn: z.iso.date().optional(),
  coefficient: z.number().positive().max(100).optional(),
  scheme: ZAssessmentScheme.optional(),
  isAnonymous: z.boolean().optional(),
  subjectId: ZAssessmentSubjectId.optional(),
  /** Absent leaves the classes untouched; an empty array clears them. */
  cohortIds: ZAssessmentCohortIds.optional()
});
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
