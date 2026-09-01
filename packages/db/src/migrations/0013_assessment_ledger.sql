-- The grading ledger (scolarité): `assessment` is the physical paper, held by an
-- organization and never by a course; `assessment_result` is one student's mark
-- on it. Generated from schema.ts. Renamed from its random drizzle-kit tag so the
-- journal stays readable. See prd/scolarite/README.md §2.1.
CREATE TYPE "public"."ASSESSMENT_KIND" AS ENUM('DS', 'COLLE');--> statement-breakpoint
CREATE TABLE "assessment" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now(),
	"organization_id" uuid NOT NULL,
	"kind" "ASSESSMENT_KIND" NOT NULL,
	"title" varchar(200) NOT NULL,
	"held_on" date NOT NULL,
	"coefficient" double precision DEFAULT 1 NOT NULL,
	"scheme" integer DEFAULT 1 NOT NULL,
	"is_anonymous" boolean DEFAULT false NOT NULL,
	"created_by_profile_id" uuid
);
--> statement-breakpoint
CREATE TABLE "assessment_result" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"assessment_id" uuid NOT NULL,
	"profile_id" uuid NOT NULL,
	"value" double precision,
	"comment" text,
	"reported_by_profile_id" uuid NOT NULL,
	"reported_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "assessment_result_assessment_id_profile_id_unique" UNIQUE("assessment_id","profile_id")
);
--> statement-breakpoint
ALTER TABLE "assessment" ADD CONSTRAINT "assessment_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "assessment" ADD CONSTRAINT "assessment_created_by_profile_id_fkey" FOREIGN KEY ("created_by_profile_id") REFERENCES "public"."profile"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "assessment_result" ADD CONSTRAINT "assessment_result_assessment_id_fkey" FOREIGN KEY ("assessment_id") REFERENCES "public"."assessment"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "assessment_result" ADD CONSTRAINT "assessment_result_profile_id_fkey" FOREIGN KEY ("profile_id") REFERENCES "public"."profile"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "assessment_result" ADD CONSTRAINT "assessment_result_reported_by_profile_id_fkey" FOREIGN KEY ("reported_by_profile_id") REFERENCES "public"."profile"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "idx_assessment_organization_id" ON "assessment" USING btree ("organization_id");--> statement-breakpoint
CREATE INDEX "idx_assessment_result_assessment_id" ON "assessment_result" USING btree ("assessment_id");