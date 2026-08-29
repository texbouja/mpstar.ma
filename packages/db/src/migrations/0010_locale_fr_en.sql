-- MPStar teaches the sciences in French. English is a subject, so its teachers
-- and students may switch the interface to it; no other locale is offered, and
-- none is storable any more.
--
-- Postgres cannot drop a value from an enum, so the type is rebuilt and every
-- column carried across. Three details this migration must get right, and that
-- a generated one does not:
--
--   1. `lesson_versions` selects `lesson_language.locale`, and Postgres refuses
--      to alter the type of a column a view depends on. The view is dropped
--      first and recreated identically at the end.
--   2. A row on a withdrawn locale would fail a bare cast. Anything that is not
--      English falls back to French rather than aborting the deploy.
--   3. Defaults are dropped before the type changes and restored after, so the
--      default expression is never of the wrong type mid-flight.
DROP VIEW IF EXISTS "lesson_versions";--> statement-breakpoint
ALTER TABLE "profile" ALTER COLUMN "locale" DROP DEFAULT;--> statement-breakpoint
ALTER TABLE "lesson_language" ALTER COLUMN "locale" DROP DEFAULT;--> statement-breakpoint
ALTER TABLE "course_import_draft" ALTER COLUMN "locale" DROP DEFAULT;--> statement-breakpoint
ALTER TYPE "public"."LOCALE" RENAME TO "LOCALE_old";--> statement-breakpoint
CREATE TYPE "public"."LOCALE" AS ENUM('fr', 'en');--> statement-breakpoint
ALTER TABLE "profile" ALTER COLUMN "locale" SET DATA TYPE "public"."LOCALE" USING (CASE WHEN "locale" IS NULL THEN NULL WHEN "locale"::text = 'en' THEN 'en' ELSE 'fr' END)::"public"."LOCALE";--> statement-breakpoint
ALTER TABLE "lesson_language" ALTER COLUMN "locale" SET DATA TYPE "public"."LOCALE" USING (CASE WHEN "locale" IS NULL THEN NULL WHEN "locale"::text = 'en' THEN 'en' ELSE 'fr' END)::"public"."LOCALE";--> statement-breakpoint
ALTER TABLE "course_import_draft" ALTER COLUMN "locale" SET DATA TYPE "public"."LOCALE" USING (CASE WHEN "locale" IS NULL THEN NULL WHEN "locale"::text = 'en' THEN 'en' ELSE 'fr' END)::"public"."LOCALE";--> statement-breakpoint
DROP TYPE "public"."LOCALE_old";--> statement-breakpoint
ALTER TABLE "profile" ALTER COLUMN "locale" SET DEFAULT 'fr';--> statement-breakpoint
ALTER TABLE "lesson_language" ALTER COLUMN "locale" SET DEFAULT 'fr';--> statement-breakpoint
ALTER TABLE "course_import_draft" ALTER COLUMN "locale" SET DEFAULT 'fr';--> statement-breakpoint
CREATE VIEW "lesson_versions" AS SELECT llh.old_content, llh.new_content, llh."timestamp", ll.locale, ll.lesson_id FROM lesson_language_history llh JOIN lesson_language ll ON ll.id = llh.lesson_language_id;
