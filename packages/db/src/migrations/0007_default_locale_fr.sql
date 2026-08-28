ALTER TABLE "course_import_draft" ALTER COLUMN "locale" SET DEFAULT 'fr';--> statement-breakpoint
ALTER TABLE "lesson" ALTER COLUMN "is_unlocked" SET DEFAULT true;--> statement-breakpoint
ALTER TABLE "lesson_language" ALTER COLUMN "locale" SET DEFAULT 'fr';--> statement-breakpoint
ALTER TABLE "profile" ALTER COLUMN "locale" SET DEFAULT 'fr';