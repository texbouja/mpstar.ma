/**
 * Locale MPStar falls back to whenever nothing more specific is known.
 *
 * It backs three separate things that must agree, or content written under one
 * locale becomes invisible when read under another:
 *  - the dashboard UI language (`apps/dashboard/src/lib/utils/functions/translations.ts`)
 *  - the `locale` column defaults in `packages/db/src/schema.ts` (`profile`,
 *    `lesson_language`, `course_import_draft`)
 *  - the locale used to read lesson content back (lesson editor, AI tutor tools)
 *
 * `packages/db` depends on `@cio/utils`, so the schema keeps its own literal
 * rather than importing this — drizzle-kit reads the schema before `dist/`
 * exists. Change both together.
 */
export const DEFAULT_LOCALE = 'fr';
