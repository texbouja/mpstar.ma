import * as z from 'zod';

import { ZSlug } from '../shared/slug';

/**
 * A devoir libre — the teacher publishes a statement, learners hand files back,
 * a mark and an appreciation come afterwards and stay optional.
 *
 * It is an `exercise` in the schema and stops being one on screen: nothing here
 * mentions a question. The FILE_UPLOAD question that carries the upload is
 * created by the service, never by the client.
 *
 * See prd/espace-de-cours/plan-execution.md § Lot B.
 */

/** A learner's mark on a devoir libre is out of 20, as at the school ledger. */
export const HOMEWORK_MAX_MARK = 20;

/** The statement: a file handed to the class, or text the teacher wrote. */
export const ZHomeworkStatement = z.union([
  z.object({
    type: z.literal('file'),
    fileKey: z.string().min(1),
    fileName: z.string().min(1),
    mimeType: z.string().optional(),
    size: z.number().int().nonnegative().optional()
  }),
  z.object({
    type: z.literal('markdown'),
    sourceMarkdown: z.string().min(1)
  })
]);
export type THomeworkStatement = z.infer<typeof ZHomeworkStatement>;

export const ZHomeworkCreate = z.object({
  title: z.string().min(1),
  description: z.string().optional(),
  lessonId: z.string().optional(),
  sectionId: z.string().optional(),
  order: z.number().int().optional(),
  slug: ZSlug.optional(),
  statement: ZHomeworkStatement.optional(),
  dueBy: z.string().optional(),
  /** Off by default: a deadline labels a late hand-in unless the teacher closes it. */
  enforceDueBy: z.boolean().optional()
});
export type THomeworkCreate = z.infer<typeof ZHomeworkCreate>;

/** Marking a devoir libre: three fields, and not one more. */
export const ZHomeworkGrade = z.object({
  total: z.number().min(0).max(HOMEWORK_MAX_MARK).nullable().optional(),
  feedback: z.string().nullable().optional(),
  feedbackFile: z
    .object({
      fileKey: z.string().min(1),
      fileName: z.string().min(1),
      mimeType: z.string().optional(),
      size: z.number().int().nonnegative().optional()
    })
    .nullable()
    .optional()
});
export type THomeworkGrade = z.infer<typeof ZHomeworkGrade>;

export const ZHomeworkExtension = z.object({
  profileId: z.string().min(1),
  extendedUntil: z.string().min(1)
});
export type THomeworkExtension = z.infer<typeof ZHomeworkExtension>;

export const ZHomeworkExtensionParam = z.object({
  courseId: z.string().min(1),
  exerciseId: z.string().min(1),
  profileId: z.string().min(1)
});
