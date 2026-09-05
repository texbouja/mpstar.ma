CREATE TABLE "class_group" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now(),
	"organization_id" uuid NOT NULL,
	"cohort_id" uuid NOT NULL,
	"kind" varchar(10) NOT NULL,
	"name" varchar(120) NOT NULL,
	"position" integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE "class_group_member" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"class_group_id" uuid NOT NULL,
	"profile_id" uuid NOT NULL,
	CONSTRAINT "class_group_member_class_group_id_profile_id_unique" UNIQUE("class_group_id","profile_id")
);
--> statement-breakpoint
ALTER TABLE "seance" ADD COLUMN "group_id" uuid;--> statement-breakpoint
ALTER TABLE "seance_rule" ADD COLUMN "group_id" uuid;--> statement-breakpoint
ALTER TABLE "class_group" ADD CONSTRAINT "class_group_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "class_group" ADD CONSTRAINT "class_group_cohort_id_fkey" FOREIGN KEY ("cohort_id") REFERENCES "public"."cohort"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "class_group_member" ADD CONSTRAINT "class_group_member_class_group_id_fkey" FOREIGN KEY ("class_group_id") REFERENCES "public"."class_group"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "class_group_member" ADD CONSTRAINT "class_group_member_profile_id_fkey" FOREIGN KEY ("profile_id") REFERENCES "public"."profile"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "idx_class_group_cohort_id" ON "class_group" USING btree ("cohort_id" uuid_ops);--> statement-breakpoint
CREATE INDEX "idx_class_group_member_profile_id" ON "class_group_member" USING btree ("profile_id" uuid_ops);--> statement-breakpoint
ALTER TABLE "seance" ADD CONSTRAINT "seance_group_id_fkey" FOREIGN KEY ("group_id") REFERENCES "public"."class_group"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "seance_rule" ADD CONSTRAINT "seance_rule_group_id_fkey" FOREIGN KEY ("group_id") REFERENCES "public"."class_group"("id") ON DELETE set null ON UPDATE no action;