CREATE TABLE "subject" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now(),
	"organization_id" uuid NOT NULL,
	"name" varchar(120) NOT NULL,
	"short_name" varchar(30) NOT NULL,
	"position" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "subject_organization_id_name_unique" UNIQUE("organization_id","name")
);
--> statement-breakpoint
ALTER TABLE "subject" ADD CONSTRAINT "subject_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "idx_subject_organization_id" ON "subject" USING btree ("organization_id");