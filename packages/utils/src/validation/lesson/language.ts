import * as z from 'zod';

export const ZLessonLanguageGetParam = z.object({
  courseId: z.uuid(),
  lessonId: z.uuid()
});

export type TLessonLanguageGetParam = z.infer<typeof ZLessonLanguageGetParam>;

export const ZLessonLanguageGetByLocaleParam = z.object({
  courseId: z.uuid(),
  lessonId: z.uuid(),
  locale: z.enum(['fr', 'en'])
});

export type TLessonLanguageGetByLocaleParam = z.infer<typeof ZLessonLanguageGetByLocaleParam>;

export const ZLessonLanguageCreate = z.object({
  locale: z.enum(['fr', 'en']),
  content: z.string().optional()
});

export type TLessonLanguageCreate = z.infer<typeof ZLessonLanguageCreate>;

export const ZLessonLanguageUpdate = z.object({
  content: z.string().optional()
});

export type TLessonLanguageUpdate = z.infer<typeof ZLessonLanguageUpdate>;
