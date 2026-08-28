import * as z from 'zod';

import { ZExamPaperImportMath } from './import';
import { ZExamPaperResourceKind, ZExamPaperTaxonomy, ZExamPaperVisibility } from './exam-paper';

/**
 * The azprose archive contract — a `.zip` holding a manifest, the markdown, and
 * the figures it references:
 *
 *   bundle.zip
 *   ├── bundle.json      ← this schema
 *   ├── enonce.md
 *   ├── corrige.md
 *   └── images/fig-1.png
 *
 * The JSON import route already accepts a self-contained payload. An archive
 * exists for the one thing JSON cannot carry: figures. A paper whose statement
 * is a schéma is not an edge case in a prépa library — it is most of physics.
 *
 * Resources point at files rather than inlining their text, so an author can
 * open the same `.md` in their editor and in the archive without a copy step.
 */
export const ZExamPaperArchiveResource = z.object({
  kind: ZExamPaperResourceKind,
  /** Path of the markdown file inside the archive, e.g. `enonce.md`. */
  file: z.string().min(1).max(255),
  visibility: ZExamPaperVisibility.default('public'),
  isPublished: z.boolean().default(true)
});
export type TExamPaperArchiveResource = z.infer<typeof ZExamPaperArchiveResource>;

export const ZExamPaperArchiveManifest = ZExamPaperTaxonomy.extend({
  title: z.string().min(1).max(200),
  description: z.string().max(2000).optional(),
  isPublished: z.boolean().default(false),
  math: ZExamPaperImportMath.default({ engine: 'mathjax', packages: [], preamble: '' }),
  resources: z.array(ZExamPaperArchiveResource).min(1).max(2)
});
export type TExamPaperArchiveManifest = z.infer<typeof ZExamPaperArchiveManifest>;
