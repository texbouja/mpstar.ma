CREATE TABLE "assessment_cohort" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"assessment_id" uuid NOT NULL,
	"cohort_id" uuid NOT NULL,
	CONSTRAINT "assessment_cohort_assessment_id_cohort_id_unique" UNIQUE("assessment_id","cohort_id")
);
--> statement-breakpoint
ALTER TABLE "assessment" ADD COLUMN "subject_id" uuid;--> statement-breakpoint
ALTER TABLE "assessment_cohort" ADD CONSTRAINT "assessment_cohort_assessment_id_fkey" FOREIGN KEY ("assessment_id") REFERENCES "public"."assessment"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "assessment_cohort" ADD CONSTRAINT "assessment_cohort_cohort_id_fkey" FOREIGN KEY ("cohort_id") REFERENCES "public"."cohort"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "idx_assessment_cohort_assessment_id" ON "assessment_cohort" USING btree ("assessment_id");--> statement-breakpoint
CREATE INDEX "idx_assessment_cohort_cohort_id" ON "assessment_cohort" USING btree ("cohort_id");--> statement-breakpoint
ALTER TABLE "assessment" ADD CONSTRAINT "assessment_subject_id_fkey" FOREIGN KEY ("subject_id") REFERENCES "public"."subject"("id") ON DELETE set null ON UPDATE no action;