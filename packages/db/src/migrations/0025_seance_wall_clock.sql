CREATE TABLE "seance_rule" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now(),
	"organization_id" uuid NOT NULL,
	"cohort_id" uuid NOT NULL,
	"subject_id" uuid NOT NULL,
	"teacher_profile_id" uuid,
	"room" varchar(120),
	"starts_on" date NOT NULL,
	"starts_at_local" varchar(5) NOT NULL,
	"ends_at_local" varchar(5) NOT NULL,
	"timezone" varchar(64) DEFAULT 'Africa/Casablanca' NOT NULL,
	"rrule" varchar(500) NOT NULL,
	"exdates" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"created_by_profile_id" uuid
);
--> statement-breakpoint
DROP INDEX "idx_seance_starts_at";--> statement-breakpoint
ALTER TABLE "seance" ALTER COLUMN "starts_at" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "seance" ALTER COLUMN "ends_at" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "seance" ADD COLUMN "starts_local" timestamp;--> statement-breakpoint
ALTER TABLE "seance" ADD COLUMN "ends_local" timestamp;--> statement-breakpoint
ALTER TABLE "seance" ADD COLUMN "timezone" varchar(64) DEFAULT 'Africa/Casablanca' NOT NULL;--> statement-breakpoint
ALTER TABLE "seance" ADD COLUMN "rule_id" uuid;--> statement-breakpoint
ALTER TABLE "seance" ADD COLUMN "is_detached" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "seance_rule" ADD CONSTRAINT "seance_rule_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "seance_rule" ADD CONSTRAINT "seance_rule_cohort_id_fkey" FOREIGN KEY ("cohort_id") REFERENCES "public"."cohort"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "seance_rule" ADD CONSTRAINT "seance_rule_subject_id_fkey" FOREIGN KEY ("subject_id") REFERENCES "public"."subject"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "seance_rule" ADD CONSTRAINT "seance_rule_teacher_profile_id_fkey" FOREIGN KEY ("teacher_profile_id") REFERENCES "public"."profile"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "seance_rule" ADD CONSTRAINT "seance_rule_created_by_profile_id_fkey" FOREIGN KEY ("created_by_profile_id") REFERENCES "public"."profile"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "idx_seance_rule_organization_id" ON "seance_rule" USING btree ("organization_id");--> statement-breakpoint
CREATE INDEX "idx_seance_rule_cohort_id" ON "seance_rule" USING btree ("cohort_id");--> statement-breakpoint
ALTER TABLE "seance" ADD CONSTRAINT "seance_rule_id_fkey" FOREIGN KEY ("rule_id") REFERENCES "public"."seance_rule"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "idx_seance_rule_id" ON "seance" USING btree ("rule_id");--> statement-breakpoint
CREATE INDEX "idx_seance_starts_local" ON "seance" USING btree ("starts_local");--> statement-breakpoint
-- Backfill: the séances that already exist were stored as instants. Convert them
-- once, in the school's timezone, before the instant columns are dropped by the
-- next migration. Written by hand — drizzle-kit generates schema, not data.
--
-- Postgres resolves this with its own tzdata, and the rows concerned all predate
-- the 20 September 2026 return to GMT (décret n° 2.26.530), so the +01:00 in
-- force at the time is unambiguous.
UPDATE "seance"
SET "starts_local" = ("starts_at" AT TIME ZONE 'Africa/Casablanca'),
    "ends_local" = ("ends_at" AT TIME ZONE 'Africa/Casablanca')
WHERE "starts_local" IS NULL AND "starts_at" IS NOT NULL;
