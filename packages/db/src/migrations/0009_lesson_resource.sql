CREATE TABLE IF NOT EXISTS "lesson_resource" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now(),
  "lesson_id" uuid NOT NULL,
  "title" varchar(255) NOT NULL,
  "position" integer DEFAULT 0 NOT NULL,
  "content_html" text NOT NULL,
  "source_markdown" text NOT NULL,
  "math" jsonb DEFAULT '{"packages":[],"preamble":""}'::jsonb,
  "math_errors" jsonb DEFAULT '[]'::jsonb
);

DO $$ BEGIN
  ALTER TABLE "lesson_resource"
    ADD CONSTRAINT "lesson_resource_lesson_id_fkey"
    FOREIGN KEY ("lesson_id") REFERENCES "public"."lesson"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

CREATE INDEX IF NOT EXISTS "idx_lesson_resource_lesson_id"
  ON "lesson_resource" USING btree ("lesson_id", "position");
