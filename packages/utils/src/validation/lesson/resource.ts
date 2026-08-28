import { z } from 'zod';

/**
 * A lesson resource is authored elsewhere (azprose, a plain `.md`) and rendered
 * once at ingest. The `math` block travels with the source so the page
 * reproduces the author's editor — and so the library can be re-rendered later
 * without asking them to re-export.
 */
export const ZLessonResourceMath = z.object({
  packages: z.array(z.string()).default([]),
  preamble: z.string().default('')
});

export const ZLessonResourceCreate = z.object({
  title: z.string().min(1).max(255),
  markdown: z.string().min(1),
  math: ZLessonResourceMath.default({ packages: [], preamble: '' })
});
export type TLessonResourceCreate = z.infer<typeof ZLessonResourceCreate>;

export const ZLessonResourceParam = z.object({
  resourceId: z.string().uuid()
});
