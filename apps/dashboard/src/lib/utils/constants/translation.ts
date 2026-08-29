import type { TLocale } from '@cio/db/types';

/**
 * The interface languages, by their own names — a reader looking for their
 * language recognises `Français` before they recognise `French`.
 *
 * MPStar teaches the sciences in French; English is a subject, so its teachers
 * and students can switch. The keys are exhaustive over `TLocale`, so adding a
 * language means widening the `LOCALE` enum in `packages/db/src/schema.ts`
 * first — and the compiler will point here.
 */
export const LANGUAGE: Record<TLocale, string> = {
  fr: 'Français',
  en: 'English'
};

export const LANGUAGES = Object.keys(LANGUAGE).map((lang) => ({
  id: lang,
  text: LANGUAGE[lang as TLocale]
}));
