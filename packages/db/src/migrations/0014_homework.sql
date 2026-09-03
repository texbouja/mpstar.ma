CREATE TYPE "public"."EXERCISE_KIND" AS ENUM('quiz', 'homework');--> statement-breakpoint
CREATE TABLE "exercise_extension" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"exercise_id" uuid NOT NULL,
	"profile_id" uuid NOT NULL,
	"extended_until" timestamp with time zone NOT NULL,
	"granted_by_profile_id" uuid,
	"granted_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "exercise_extension_exercise_profile_unique" UNIQUE("exercise_id","profile_id")
);
--> statement-breakpoint
ALTER TABLE "exercise" ADD COLUMN "kind" "EXERCISE_KIND" DEFAULT 'quiz' NOT NULL;--> statement-breakpoint
ALTER TABLE "exercise" ADD COLUMN "enforce_due_by" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "submission" ADD COLUMN "feedback_file" jsonb;--> statement-breakpoint
ALTER TABLE "exercise_extension" ADD CONSTRAINT "exercise_extension_exercise_id_fkey" FOREIGN KEY ("exercise_id") REFERENCES "public"."exercise"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "exercise_extension" ADD CONSTRAINT "exercise_extension_profile_id_fkey" FOREIGN KEY ("profile_id") REFERENCES "public"."profile"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "exercise_extension" ADD CONSTRAINT "exercise_extension_granted_by_profile_id_fkey" FOREIGN KEY ("granted_by_profile_id") REFERENCES "public"."profile"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "idx_exercise_extension_exercise_id" ON "exercise_extension" USING btree ("exercise_id");