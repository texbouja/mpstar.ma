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

export const ZCreateAssessment = z.object({
  kind: ZAssessmentKind,
  title: z.string().min(1).max(200),
  heldOn: z.iso.date(),
  coefficient: z.number().positive().max(100),
  scheme: ZAssessmentScheme.default(1),
  isAnonymous: z.boolean().default(false)
});
export type TCreateAssessment = z.infer<typeof ZCreateAssessment>;

export const ZUpdateAssessment = z.object({
  kind: ZAssessmentKind.optional(),
  title: z.string().min(1).max(200).optional(),
  heldOn: z.iso.date().optional(),
  coefficient: z.number().positive().max(100).optional(),
  scheme: ZAssessmentScheme.optional(),
  isAnonymous: z.boolean().optional()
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
