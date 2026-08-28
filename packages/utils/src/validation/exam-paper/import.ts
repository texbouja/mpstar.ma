import * as z from 'zod';

import { ZExamPaperResourceKind, ZExamPaperTaxonomy, ZExamPaperVisibility } from './exam-paper';

/**
 * The azprose export contract.
 *
 * `math` is the part that is easy to forget and impossible to recover later: an
 * author's preamble and enabled packages live in their editor's local storage,
 * so the bundle must carry them or the macros are undefined at render time.
 */
export const ZExamPaperImportMath = z.object({
  engine: z.literal('mathjax').default('mathjax'),
  version: z.string().min(1).max(20).optional(),
  packages: z.array(z.string().min(1).max(40)).max(20).default([]),
  preamble: z.string().max(20000).default('')
});
export type TExamPaperImportMath = z.infer<typeof ZExamPaperImportMath>;

export const ZExamPaperImportResource = z.object({
  kind: ZExamPaperResourceKind,
  markdown: z.string().min(1),
  visibility: ZExamPaperVisibility.default('public'),
  isPublished: z.boolean().default(true)
});
export type TExamPaperImportResource = z.infer<typeof ZExamPaperImportResource>;

export const ZExamPaperImport = ZExamPaperTaxonomy.extend({
  title: z.string().min(1).max(200),
  description: z.string().max(2000).optional(),
  isPublished: z.boolean().default(false),
  math: ZExamPaperImportMath.default({ engine: 'mathjax', packages: [], preamble: '' }),
  resources: z.array(ZExamPaperImportResource).min(1).max(2)
});
export type TExamPaperImport = z.infer<typeof ZExamPaperImport>;
